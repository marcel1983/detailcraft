/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — values and codes only; shape-ui.js words them */
/**
 * cover/shape-form.js — what is typed in the window of a sheet profile, while it is typed: half done, with boxes still empty. Pure: no DOM, no words. Millimetres, kg.
 *
 *   draft = what checkShape of shapes.js takes, but any value may be missing (undefined, null, NaN, ''), a leg may be [null, 90], and the tables may have empty lines
 *   newDraft() → draft        fromShape(shape) → draft       of one of the program the paper is for the person to say; one of one's own keeps its own
 *   rawOf(draft) → without what is empty: what checkShape takes
 *   lookAt(draft) → { shape, wrong: { why, vars, step } | null, lacks: [{ k, step }], ready }     shape: as it would be kept, as soon as its sizes are right, with or without its name and its source
 *   drawable(draft) → { shape, guessed: [k] }        always one that can be drawn: a size that is missing is one made up for the drawing alone, and is named in `guessed`. It never goes back into the draft
 *   withForm(draft, form) → draft                    from one kind to another. A section whose sizes are all there becomes its legs
 *   withLap(draft, n) → draft                        n ribs in the side lap of the SAME sheet: its total width stays and the cover follows
 *   lapsOf(draft) → [n]                              how many ribs or waves may be lapped     lapNow(draft) → how many are
 *   weightsOf(draft, coil) → [kg or null]            what each line of the table of gauges weighs by its flat sheet, to compare
 *   STEPS   the four steps       isEmpty(v)
 */
import { SHAPES, checkShape, draftOf, measuresOf, shapeProfile, OWN, STEEL } from './shapes.js';
import { LEGS, checkLegs, legsFrom, simplify } from './legs.js';

export const STEPS = Object.freeze(['shape', 'sizes', 'laps', 'gauges']), FORMS = Object.freeze(['rib', 'wave', 'deck', 'free']);
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, isNum = (v) => typeof v === 'number' && Number.isFinite(v);
export const isEmpty = (v) => v === undefined || v === null || v === '' || (typeof v === 'number' && Number.isNaN(v));

/** Where a refusal of checkShape is put right. */
const STEP_OF = { name: 0, what: 0, legs: 1, leg: 1, fold: 1, cross: 1, back: 1, wide: 1, cover: 1, pitch: 1, depth: 1, rib: 1, ribs: 1, coil: 1, printed: 1, drawn: 1, sidelap: 2, open: 2, lapped: 2, nest: 2, laps: 2, lap: 2, slope: 2, maxlen: 2, source: 3, gauges: 3, gauge: 3, 'gauge-twice': 3, screws: 3, stitch: 3, kg: 3 };
/** Sizes for a drawing with no numbers yet. They are no product. */
const LIKE = { rib: { pitch: 200, depth: 30, cover: 1000 }, wave: { pitch: 76, depth: 18, cover: 836 }, deck: { pitch: 150, depth: 40, cover: 900 } };
const LIKE_LEGS = [[40, 60], [30, 0], [40, -60], [130, 0], [40, 60], [30, 0], [40, -60], [130, 0], [40, 60], [30, 0], [40, -60]];
const LAPPED = { rib: 1, wave: 1, deck: 0, free: 1 };

export const newDraft = () => ({ name: '', source: '', form: 'rib', use: ['roof', 'wall'], lapped: 1, drawn: true });
/** Of a wave the program has only what it covers: a copy of it laps one wave, or its total width and its flat sheet would be those of a sheet that laps nothing. */
export const fromShape = (shape) => { const of = Object.hasOwn(SHAPES, shape.key ?? ''); return { ...draftOf(shape), source: of ? '' : shape.source || '', ...(of && shape.form === 'wave' ? { lapped: 1 } : {}) }; };

const full = (row, keys) => row && keys.some((k) => !isEmpty(row[k]));
export function rawOf(d) {
  const out = {}, put = (k, v) => { if (!isEmpty(v)) out[k] = v; }, some = (o) => { const q = Object.fromEntries(Object.entries(o || {}).filter(([, v]) => !isEmpty(v))); return Object.keys(q).length ? q : null; };
  for (const k of ['name', 'source', 'form', 'coil', 'kg', 'kgT', 'minSlope', 'maxLen', 'lapped']) put(k, d[k]); out.use = [...(d.use || [])];
  if (d.form === 'free') { out.legs = (d.legs || []).map((l) => [...l]); if (isEmpty(out.lapped)) put('sideLap', d.sideLap); } else for (const k of ['cover', 'pitch', 'depth', 'top', 'base']) put(k, d[k]);
  const laps = (d.laps || []).filter((q) => full(q, ['from', 'lap'])), gauges = (d.gauges || []).filter((q) => full(q, ['label', 't', 'kg'])).map(({ label, t, kg }) => ({ label, t, ...(isEmpty(kg) ? {} : { kg }) }));
  if (laps.length) out.laps = laps; if (gauges.length) out.gauges = gauges; put('fix', some(d.fix)); put('printed', some(d.printed));
  if (d.drawn && isEmpty(out.coil) && !(d.form !== 'free' && d.form !== 'wave' && (isEmpty(d.top) || isEmpty(d.base)))) out.drawn = true;   // of ribs whose widths nobody gave no flat sheet can be worked out
  return out;
}

export function lookAt(d) {
  const raw = rawOf(d), lacks = [], need = (k, step, on) => { if (on) lacks.push({ k, step }); };
  need('name', 0, isEmpty(raw.name) || !String(raw.name).trim()); need('use', 0, !raw.use.length);
  if (d.form === 'free') need('legs', 1, !raw.legs.length); else for (const k of ['cover', 'pitch', 'depth']) need(k, 1, raw[k] === undefined);
  if (d.form === 'free') need('sideLap', 2, raw.lapped === undefined && raw.sideLap === undefined);
  const sizes = !lacks.some((q) => q.step === 1 || q.step === 2); need('source', 3, String(raw.source ?? '').trim().length < 3);
  if (!sizes) {   // the legs are looked at as soon as there are any: a crossing is told while it is drawn
    const q = d.form === 'free' && raw.legs.length ? checkLegs(raw.legs) : null; return { shape: null, wrong: q?.why ? { why: q.why, vars: q.vars, step: 1 } : null, lacks, ready: false };
  }
  const r = checkShape({ ...raw, name: lacks.some((q) => q.k === 'name') ? '-' : raw.name, source: lacks.some((q) => q.k === 'source') ? '---' : raw.source }); if (r.ok) return { shape: r.s, wrong: null, lacks, ready: !lacks.length };
  const vars = { ...r.vars }, table = r.why === 'lap' ? [d.laps, ['from', 'lap']] : r.why === 'gauge' ? [d.gauges, ['label', 't', 'kg']] : null;   // the line as it stands on the screen, empty ones counted
  if (table) { const at = table[0].map((q, i) => (full(q, table[1]) ? i + 1 : 0)).filter(Boolean); vars.n = at[vars.n - 1] ?? vars.n; }
  return { shape: null, wrong: { why: r.why, vars, step: STEP_OF[r.why] ?? 0 }, lacks, ready: false };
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
  const pitch = take('pitch', 10, OWN.coverMax) ?? (isNum(d.cover) && d.cover >= OWN.coverMin && d.cover <= OWN.coverMax ? Math.min(L.pitch, d.cover) : L.pitch), depth = take('depth', 1, OWN.depthMax) ?? Math.min(L.depth, pitch / 2), cover = take('cover', Math.max(OWN.coverMin, pitch - 0.5), OWN.coverMax) ?? Math.max(1, Math.round(L.cover / pitch)) * pitch;
  const ribs = form !== 'wave' && isNum(d.top) && isNum(d.base) && d.top > 0 && d.base >= d.top && d.base <= pitch ? { top: d.top, base: d.base } : {}, lapped = isNum(d.lapped) && d.lapped >= 0 && d.lapped <= 20 ? { lapped: d.lapped } : {};
  return { shape: { form, pitch, depth, cover, ...ribs, ...lapped }, guessed };
}

/** The legs of a section that is not free, or null when it has no true sizes. */
function legsOf(d) {
  const { shape, wrong } = lookAt({ ...d, laps: [], gauges: [], fix: {}, printed: {}, coil: null, drawn: false }); if (!shape || wrong || shape.form === 'free') return null; const { pts } = shapeProfile(shape); if (measuresOf(shape).rough) return null;
  for (const tol of [0.01, 0.05, 0.1, 0.2, 0.5]) { const legs = legsFrom(simplify(pts, tol)); if (legs.length <= LEGS.most && !checkLegs(legs).why) return { legs, lap: r3(measuresOf(shape).lap) }; } return null;
}
export function withForm(d, form) {
  if (form === d.form || !FORMS.includes(form)) return d; const out = { ...d, form, lapped: LAPPED[form], use: form === 'deck' && !d.use?.includes('deck') ? [...(d.use || []), 'deck'] : d.use };
  if (form === 'free') { if (d.legs?.length) return { ...out, ...(isEmpty(d.sideLap) ? {} : { lapped: null }) }; const q = legsOf(d); if (!q) return { ...out, legs: [] }; out.legs = q.legs; const n = isNum(d.lapped) && d.form === 'rib' ? d.lapped : 1, m = measuresOf({ form, legs: q.legs, lapped: n }); if (m.cover === null || Math.abs(m.lap - q.lap) > 1) { out.lapped = null; out.sideLap = Math.max(0, q.lap); } else out.lapped = n; /* it laps as it did: by its ribs, or by that width */ return out; }
  if (d.form === 'free') { const s = lookAt(d).shape, m = s && measuresOf(s); if (m?.pitch && m.pitch < m.cover - 1) for (const k of ['pitch', 'depth']) if (isEmpty(out[k])) out[k] = m[k]; if (m && isEmpty(out.cover)) out.cover = m.cover; }
  return out;
}

export const lapNow = (d) => (isNum(d.lapped) ? d.lapped : d.form === 'rib' ? 1 : 0);
export function withLap(d, n) {
  if (d.form === 'free') { const { sideLap: _s, ...q } = d; return { ...q, lapped: n }; }
  return { ...d, lapped: n, ...(isNum(d.cover) && isNum(d.pitch) ? { cover: r3(d.cover + (lapNow(d) - n) * d.pitch) } : {}) };
}
export function lapsOf(d) {
  const { shape } = drawable(d), step = d.form === 'wave' ? 0.5 : 1; if (d.form === 'deck') return [0, 1];
  const most = d.form === 'free' ? measuresOf(shape).ribs - 1 : Math.min(20, Math.floor((shape.cover / shape.pitch + lapNow(d)) / 2 / step + 0.01) * step), out = []; for (let n = step; n <= most + 1e-9 && out.length < 60; n += step) out.push(n); if (!out.length) out.push(1); return out;
}
export const weightsOf = (d, coil) => (d.gauges || []).map((g) => (isNum(coil) && coil > 0 && isNum(g.t) && g.t > 0 ? r3(coil / 1000 * g.t * STEEL) : null));
