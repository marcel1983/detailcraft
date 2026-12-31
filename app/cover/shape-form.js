/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — values and codes only; shape-ui.js words them */
/**
 * cover/shape-form.js — what is typed in the window of a sheet profile, while it is typed: half done, with boxes still empty. Pure: no DOM, no words. Millimetres, kg.
 *
 *   draft = what checkShape of shapes.js takes, but any value may be missing (undefined, null, NaN, ''), a leg may be [null, 90], and the tables may have empty lines
 *   newDraft() → draft        fromShape(shape) → draft       of one of the program the paper is for the person to say; one of one's own keeps its own
 *   rawOf(draft) → without what is empty: what checkShape takes
 *     Of ribs and waves a person says how many the cover holds, and the pitch follows: `count` stands in the draft for a pitch that is not worked out yet, and `total`, the total width, for a side lap in millimetres
 *   lookAt(draft) → { shape, wrong: { why, vars, step, fold, near? } | null, lacks: [{ k, step, fold }], ready }     fold: where in the window of one screen it is put right: 'main' | 'sizes' | 'laps' | 'fix' | 'limits'. near: the whole numbers next to a count that is not whole. shape: as it would be kept, as soon as its sizes are right, with or without its name and its source
 *   drawable(draft) → { shape, guessed: [k] }        always one that can be drawn: a size that is missing is one made up for the drawing alone, and is named in `guessed`. It never goes back into the draft
 *   withForm(draft, form) → draft                    from one kind to another. A section whose sizes are all there becomes its legs
 *   ribsIn(draft) → how many ribs or waves its cover holds, 10.5 of an old one, or null      withCount(draft, n), withCover(draft, mm) → draft, and the pitch follows
 *   wholesOf(draft) → [{ n, pitch, cover }]          for one that is not whole: the numbers next to it      mended(draft, n, keep) → draft put right with n: keep 'cover' and the pitch follows, or 'pitch' and the cover follows. Its total width stays either way
 *   sideOf(draft) → { by: 'ribs' | 'total', n, total, lap }      withSide(draft, { ribs } | { total }) → draft: the cover stays, and the total width follows, or is what was typed
 *   withLap(draft, n) → draft                        n ribs in the side lap of the SAME sheet: its total width stays and the cover follows
 *   lapsOf(draft) → [n]                              how many ribs or waves may be lapped     lapNow(draft) → how many are
 *   weightsOf(draft, coil) → [kg or null]            what each line of the table of gauges weighs by its flat sheet, to compare
 *   STEPS   the four steps       isEmpty(v)
 */
import { SHAPES, checkShape, draftOf, measuresOf, shapeProfile, halfWave, nearOf, pitchOf, isWhole, countOf, OWN, STEEL } from './shapes.js';
import { LEGS, checkLegs, legsFrom, simplify } from './legs.js';

export const STEPS = Object.freeze(['shape', 'sizes', 'laps', 'gauges']), FORMS = Object.freeze(['rib', 'wave', 'seam', 'deck', 'free']);
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, isNum = (v) => typeof v === 'number' && Number.isFinite(v);
export const isEmpty = (v) => v === undefined || v === null || v === '' || (typeof v === 'number' && Number.isNaN(v));

const FOLD_OF = { legs: 'sizes', leg: 'sizes', fold: 'sizes', cross: 'sizes', back: 'sizes', wide: 'sizes', rib: 'sizes', coil: 'sizes', printed: 'sizes', drawn: 'sizes', kg: 'main', nest: 'sizes', laps: 'laps', lap: 'laps', slope: 'laps', screws: 'fix', stitch: 'fix', clips: 'fix', maxlen: 'limits', span: 'limits' }, foldOf = (k) => FOLD_OF[k] || 'main';
/** Where a refusal of checkShape is put right. */
const STEP_OF = { name: 0, what: 0, legs: 1, leg: 1, fold: 1, cross: 1, back: 1, wide: 1, cover: 1, pitch: 1, depth: 1, rib: 1, ribs: 1, coil: 1, printed: 1, drawn: 1, sidelap: 2, open: 2, lapped: 2, nest: 2, laps: 2, lap: 2, slope: 2, maxlen: 2, source: 3, gauges: 3, gauge: 3, 'gauge-twice': 3, screws: 3, stitch: 3, kg: 3, count: 1, half: 1, seam: 1, total: 2, span: 3, clips: 3 };
/** Sizes for a drawing with no numbers yet. They are no product. */
const LIKE = { rib: { pitch: 200, depth: 30, cover: 1000 }, wave: { pitch: 76, depth: 18, cover: 836 }, deck: { pitch: 150, depth: 40, cover: 900 }, seam: { pitch: 400, depth: 50, cover: 400 } };
const LIKE_LEGS = [[40, 60], [30, 0], [40, -60], [130, 0], [40, 60], [30, 0], [40, -60], [130, 0], [40, 60], [30, 0], [40, -60]];
const LAPPED = { rib: 1, wave: 1, deck: 0, free: 1 }, CLIPPED = { n: 1, kind: 'fixed', screws: 2 };

/** What the papers have in common is there to begin with: an end lap of 200, a screw every 500 along the side lap. The least slope is not: it goes from 2 to 20 %, so it is empty until it is typed. */
export const newDraft = () => ({ name: '', source: '', form: 'rib', use: ['roof', 'wall'], lapped: 1, drawn: true, laps: [{ from: 0, lap: 200 }], fix: { stitch: 500 } });
/** Of a wave the program has only what it covers: a copy of it laps one wave, or its total width and its flat sheet would be those of a sheet that laps nothing. */
export const fromShape = (shape) => { const of = Object.hasOwn(SHAPES, shape.key ?? ''), { sideLap, ...d } = draftOf(shape); return { ...d, ...(sideLap === undefined ? {} : shape.form === 'free' ? { sideLap } : { total: r3(d.cover + sideLap) }), source: of ? '' : shape.source || '', ...(of && shape.form === 'wave' ? { lapped: 1 } : {}) }; };

const GAUGE = ['label', 't', 'kg', 'span'], full = (row, keys) => row && keys.some((k) => !isEmpty(row[k]));
export function rawOf(d) {
  const out = {}, put = (k, v) => { if (!isEmpty(v)) out[k] = v; }, some = (o) => { const q = Object.fromEntries(Object.entries(o || {}).filter(([, v]) => !isEmpty(v))); return Object.keys(q).length ? q : null; };
  const seam = d.form === 'seam'; for (const k of ['name', 'source', 'form', 'coil', 'kg', 'kgT', 'minSlope', 'maxLen', 'maxSpan', ...(seam ? [] : ['lapped'])]) put(k, d[k]); out.use = [...(d.use || [])];
  if (d.form === 'free') { out.legs = (d.legs || []).map((l) => [...l]); if (isEmpty(out.lapped)) put('sideLap', d.sideLap); }
  else if (seam) { for (const k of ['cover', 'depth', 'seam']) put(k, d[k]); put('clips', some(d.clips)); }
  else {
    for (const k of ['cover', 'pitch', 'depth', 'top', 'base']) put(k, d[k]); if (isEmpty(d.pitch) && isNum(d.count) && d.count > 0 && isNum(d.cover)) out.pitch = pitchOf(d.cover, d.count);
    if (isEmpty(out.lapped) && isNum(d.total) && isNum(d.cover)) out.sideLap = r3(d.total - d.cover);
  }
  const laps = (d.laps || []).filter((q) => full(q, ['from', 'lap'])), gauges = (d.gauges || []).filter((q) => full(q, GAUGE)).map(({ label, t, kg, span }) => ({ label, t, ...(isEmpty(kg) ? {} : { kg }), ...(isEmpty(span) ? {} : { span }) }));
  if (laps.length && !seam) out.laps = laps; if (gauges.length) out.gauges = gauges; put('fix', some(seam ? { screw: d.fix?.screw } : d.fix)); if (!seam) put('printed', some(d.printed));
  if (d.drawn && !seam && isEmpty(out.coil) && !(d.form !== 'free' && d.form !== 'wave' && (isEmpty(d.top) || isEmpty(d.base)))) out.drawn = true;   // of ribs whose widths nobody gave no flat sheet can be worked out
  return out;
}

export function lookAt(d) {
  const raw = rawOf(d), lacks = [], need = (k, step, on) => { if (on) lacks.push({ k, step, fold: k === 'legs' ? 'sizes' : 'main' }); }, no = (why, vars, more = {}) => ({ why, vars, step: STEP_OF[why] ?? 0, fold: foldOf(why), ...more });
  need('name', 0, isEmpty(raw.name) || !String(raw.name).trim()); need('use', 0, !raw.use.length);
  if (d.form === 'free') need('legs', 1, !raw.legs.length); else for (const k of d.form === 'seam' ? ['cover', 'depth', 'seam'] : ['cover', 'pitch', 'depth']) need(k, 1, raw[k] === undefined && !(k === 'pitch' && isNum(d.count)));
  if (d.form === 'free') need('sideLap', 2, raw.lapped === undefined && raw.sideLap === undefined); else if (d.form !== 'seam') need('total', 2, raw.lapped === undefined && d.total !== undefined && isEmpty(d.total));
  const sizes = !lacks.some((q) => q.step === 1 || q.step === 2); need('source', 3, String(raw.source ?? '').trim().length < 3);
  if (!sizes) {   // the legs are looked at as soon as there are any: a crossing is told while it is drawn
    const q = d.form === 'free' && raw.legs.length ? checkLegs(raw.legs) : null; return { shape: null, wrong: q?.why ? no(q.why, q.vars) : null, lacks, ready: false };
  }
  if (d.form !== 'free' && d.form !== 'seam') {   // how many ribs or waves: a whole number, since no sheet is turned over
    const n = ribsIn(d), half = halfWave(raw), near = half || !isWhole(n) ? wholesOf(d) : null; if (near) return { shape: null, wrong: no(half ? 'half' : 'count', { n: half ? half.n : r3(n), a: near[0]?.n ?? 1, b: near.at(-1)?.n ?? 1 }, { near }), lacks, ready: false };
  }
  const r = checkShape({ ...raw, name: lacks.some((q) => q.k === 'name') ? '-' : raw.name, source: lacks.some((q) => q.k === 'source') ? '---' : raw.source }); if (r.ok) return { shape: r.s, wrong: null, lacks, ready: !lacks.length };
  const vars = { ...r.vars }, table = r.why === 'lap' ? [d.laps, ['from', 'lap']] : r.why === 'gauge' ? [d.gauges, GAUGE] : null;   // the line as it stands on the screen, empty ones counted
  if (table) { const at = table[0].map((q, i) => (full(q, table[1]) ? i + 1 : 0)).filter(Boolean); vars.n = at[vars.n - 1] ?? vars.n; }
  return { shape: null, wrong: no(r.why, vars), lacks, ready: false };
}

export function drawable(d) {
  const guessed = [];
  if (d.form === 'free') {
    const legs = []; for (const l of (d.legs || []).slice(0, LEGS.most)) { if (!isNum(l?.[0]) || !isNum(l[1]) || l[0] < LEGS.min || l[0] > LEGS.max || Math.abs(l[1]) > 360) break; legs.push([l[0], l[1]]); }   // up to the first one that is not whole
    if (!legs.length) guessed.push('legs'); const shape = { form: 'free', legs: legs.length ? legs : LIKE_LEGS }, lap = isNum(d.lapped) ? { lapped: d.lapped } : isNum(d.sideLap) && d.sideLap >= 0 ? { sideLap: d.sideLap } : {};
    for (const x of [guessed.length ? { lapped: 1 } : lap, { sideLap: 0 }]) if (x.lapped !== undefined || x.sideLap !== undefined) { const m = measuresOf({ ...shape, ...x }); if (m.cover !== null && m.cover > 0) { if (x.sideLap === 0 && lap.sideLap !== 0) guessed.push('sideLap'); return { shape: { ...shape, ...x }, guessed }; } }
    return { shape: { ...shape, sideLap: 0 }, guessed: [...guessed, 'sideLap'] };
  }
  const L = LIKE[d.form] || LIKE.rib, form = LIKE[d.form] ? d.form : 'rib', take = (k, lo, hi) => { if (isNum(d[k]) && d[k] >= lo && d[k] <= hi) return d[k]; guessed.push(k); return null; };
  if (form === 'seam') return { shape: { form, cover: take('cover', OWN.coverMin, OWN.coverMax) ?? L.cover, depth: take('depth', 1, OWN.depthMax) ?? L.depth, seam: d.seam === 90 ? 90 : 180 }, guessed };
  if (isEmpty(d.pitch) && isNum(d.count) && d.count >= 1 && isNum(d.cover)) d = { ...d, pitch: pitchOf(d.cover, d.count) };
  const pitch = take('pitch', 10, OWN.coverMax) ?? (isNum(d.cover) && d.cover >= OWN.coverMin && d.cover <= OWN.coverMax ? Math.min(L.pitch, d.cover) : L.pitch), depth = take('depth', 1, OWN.depthMax) ?? Math.min(L.depth, pitch / 2), cover = take('cover', Math.max(OWN.coverMin, pitch - 0.5), OWN.coverMax) ?? Math.max(1, Math.round(L.cover / pitch)) * pitch;
  const ribs = form !== 'wave' && isNum(d.top) && isNum(d.base) && d.top > 0 && d.base >= d.top && d.base <= pitch ? { top: d.top, base: d.base } : {}, lapped = isNum(d.lapped) && d.lapped >= 0 && d.lapped <= 20 ? { lapped: d.lapped } : isNum(d.total) && d.total >= cover && d.total <= 2 * cover ? { sideLap: r3(d.total - cover) } : d.total !== undefined ? (guessed.push('sideLap'), { lapped: LAPPED[form] }) : {};
  return { shape: { form, pitch, depth, cover, ...ribs, ...lapped }, guessed };
}

/** The legs of a section that is not free, or null when it has no true sizes. */
function legsOf(d) {
  const { shape, wrong } = lookAt({ ...d, laps: [], gauges: [], fix: {}, printed: {}, coil: null, drawn: false }); if (!shape || wrong || shape.form === 'free') return null; const { pts } = shapeProfile(shape); if (measuresOf(shape).rough) return null;
  for (const tol of [0.01, 0.05, 0.1, 0.2, 0.5]) { const legs = legsFrom(simplify(pts, tol)); if (legs.length <= LEGS.most && !checkLegs(legs).why) return { legs, lap: r3(measuresOf(shape).lap) }; } return null;
}
export function withForm(d, form) {
  if (form === d.form || !FORMS.includes(form)) return d; if (form === 'seam') return { ...d, form, seam: d.seam ?? 180, clips: { ...CLIPPED, ...d.clips } };   // its laps and screws wait in the draft, for the case that it is changed back
  if (d.form === 'seam' && form !== 'free') return { ...d, form, lapped: isEmpty(d.lapped) && d.total === undefined ? LAPPED[form] : form === 'deck' ? 0 : d.lapped || (d.total === undefined ? 1 : null), use: form === 'deck' && !d.use?.includes('deck') ? [...(d.use || []), 'deck'] : d.use };
  const { total: _t, ...kept } = d, out = { ...(form === 'free' ? kept : d), form, lapped: form !== 'free' && d.form !== 'free' && isEmpty(d.lapped) && d.total !== undefined ? null : LAPPED[form], use: form === 'deck' && !d.use?.includes('deck') ? [...(d.use || []), 'deck'] : d.use };
  if (form === 'free') { if (d.legs?.length) return { ...out, ...(isEmpty(d.sideLap) ? {} : { lapped: null }) }; const q = legsOf(d); if (!q) return { ...out, legs: [] }; out.legs = q.legs; const n = isNum(d.lapped) && d.form === 'rib' ? d.lapped : 1, m = measuresOf({ form, legs: q.legs, lapped: n }); if (m.cover === null || Math.abs(m.lap - q.lap) > 1) { out.lapped = null; out.sideLap = Math.max(0, q.lap); } else out.lapped = n; /* it laps as it did: by its ribs, or by that width */ return out; }
  if (d.form === 'free') { const s = lookAt(d).shape, m = s && measuresOf(s); if (m?.pitch && m.pitch < m.cover - 1) for (const k of ['pitch', 'depth']) if (isEmpty(out[k]) && !(k === 'pitch' && isNum(out.count))) out[k] = m[k]; if (m && isEmpty(out.cover)) out.cover = m.cover; }
  return out;
}

// ---- how many ribs or waves, and the side lap, as they are asked for in one screen

export const ribsIn = (d) => (isEmpty(d.pitch) ? (isNum(d.count) ? d.count : null) : countOf({ form: d.form, cover: d.cover, pitch: d.pitch }));
const counted = (d, count, more = {}) => { const { pitch: _p, ...q } = d; return { ...q, count, ...more }; };
export const withCount = (d, n) => counted(d, isEmpty(n) ? null : n);
export function withCover(d, cover) { const n = ['rib', 'wave', 'deck'].includes(d.form) ? ribsIn(d) : null; return n === null ? { ...d, cover } : isWhole(n) ? counted(d, Math.round(n), { cover }) : { ...d, cover }; }
export function wholesOf(d) { const n = ribsIn(d), pitch = isEmpty(d.pitch) ? d.cover / n : d.pitch; return isNum(n) && n > 0 && isNum(d.cover) && !isWhole(n) ? nearOf(d.cover, pitch) : []; }
const totalOf = (d) => (isNum(d.total) && isEmpty(d.lapped) ? d.total : (() => { const { shape, guessed } = drawable(d); return guessed.length ? null : measuresOf(shape).wide; })());
export function sideOf(d) {
  const total = totalOf(d), whole = isNum(d.lapped) && Number.isInteger(d.lapped), n = whole ? d.lapped : isEmpty(d.lapped) && d.total === undefined ? LAPPED[d.form] ?? null : null; return { by: n === null ? 'total' : 'ribs', n, total, lap: total === null || !isNum(d.cover) ? null : r3(total - d.cover) };
}
export function withSide(d, { ribs, total }) { if (d.form === 'free') return ribs === undefined ? d : withLap(d, ribs); const { sideLap: _s, total: _t, ...q } = d; return ribs === undefined ? { ...q, lapped: null, total: isEmpty(total) ? null : total } : { ...q, lapped: ribs }; }
export function mended(d, n, keep = 'cover') {
  const was = ribsIn(d), pitch = isEmpty(d.pitch) ? d.cover / was : d.pitch, wide = isNum(d.lapped) ? r3(d.cover + d.lapped * pitch) : d.total ?? null, cover = keep === 'pitch' ? r3(n * pitch) : d.cover, q = keep === 'pitch' && !isEmpty(d.pitch) ? { ...d, cover } : counted(d, n, { cover }); if (wide === null) return q;
  const step = cover / n, over = (wide - cover) / step, near = Math.round(over); return Math.abs(over - near) < 0.01 && near >= 1 ? withSide(q, { ribs: near }) : withSide(q, { total: wide });
}

export const lapNow = (d) => (isNum(d.lapped) ? d.lapped : d.form === 'rib' ? 1 : 0);
export function withLap(d, n) {
  if (d.form === 'free') { const { sideLap: _s, ...q } = d; return { ...q, lapped: n }; }
  return { ...d, lapped: n, ...(isNum(d.cover) && isNum(d.pitch) ? { cover: r3(d.cover + (lapNow(d) - n) * d.pitch) } : {}) };
}
export function lapsOf(d) {
  const { shape } = drawable(d), step = 1; if (d.form === 'deck') return [0, 1];
  const most = d.form === 'free' ? measuresOf(shape).ribs - 1 : Math.min(20, Math.floor((shape.cover / shape.pitch + lapNow(d)) / 2 + 0.01)), out = []; for (let n = step; n <= most + 1e-9 && out.length < 60; n += step) out.push(n); if (!out.length) out.push(1); return out;
}
export const weightsOf = (d, coil) => (d.gauges || []).map((g) => (isNum(coil) && coil > 0 && isNum(g.t) && g.t > 0 ? r3(coil / 1000 * g.t * STEEL) : null));
