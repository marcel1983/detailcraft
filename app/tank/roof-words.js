/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/roof-words.js — what is said of the cone roof of a tank (tank/roof.js, gen-tank-roof.js), in the words of the language file (keys 'gen.tank.roof.'). No DOM.
 *
 *   slopeText(P, t) → '1:16 (3.6°)'      roofLines(P, rec, t) → [[id, label, text]] of the form and the general sheet
 *   roofFails(P, sys, t) → [[who, sentence]] what does not comply      roofOpen(P, sys, t) → [sentence]: what nobody could compare
 *   withRoof(res, P) → res with it: roof, summary.roof, and in `open` what is left of the roof for others      roofLeft(P) → [{ id, clause }]
 *   weightSaid(P, rec) → { made, typed [[key of the field, kg]] }: what the wind and the earthquake were given for the roof, against what is made      weightText(P, rec, t) → a sentence, or ''
 *   roofTables(res, t, ref) → its tables in the calculation report
 */
import { len, small, thick, plateName } from './words.js';

const K = 'gen.tank.roof.', deg = (a) => String(Math.round(a * 180 / Math.PI * 10) / 10);
export const slopeText = (P, t) => t(K + 'slope', { run: String(Math.round(P.run * 100) / 100), a: deg(Math.atan(P.tan)) });
const run = (v) => '1:' + Math.round(v * 100) / 100;   // i18n-ignore: a slope
const figure = (r, v, sys) => (r.id === 'slope' ? run(v) : r.id === 'n' ? String(v) : ['dead', 'live', 'ext'].includes(r.id) ? Math.round(v * 100) / 100 + ' kPa' :   // i18n-ignore: a unit
     r.id === 't' ? thick(v, sys) : ['lap', 'load-t', 'wear-t', 'col-t', 'raf-t', 'guide', 'wear-w', 'legs', 'apart'].includes(r.id) ? small(v, sys) : r.id === 'slim' ? String(Math.round(v)) : len(v, sys));
export const roofPart = (r, t) => t(K + 'row.' + r.id);
export const askText = (r, sys, t) => (r.least !== undefined ? t(K + 'least', { v: figure(r, r.least, sys) }) : r.most !== undefined ? t(K + (r.id === 'slope' ? 'most-flat' : 'most'), { v: figure(r, r.most, sys) }) : '-');
export const madeText = (r, sys) => figure(r, r.v, sys);
export const okText = (r, t) => t(K + (r.ok === null ? (r.lacks ? 'lacks.' + r.lacks : 'unread') : r.ok ? 'ok' : 'bad'));

export const roofFails = (P, sys, t) => P.rows.filter((r) => r.ok === false).map((r) => [t(K + 'part'), t(K + 'fail', { what: roofPart(r, t), v: madeText(r, sys), ask: askText(r, sys, t), ref: r.ref })]);
export const roofOpen = (P, sys, t) => P.rows.filter((r) => r.ok === null).map((r) => t(K + 'left-row', { what: roofPart(r, t), v: madeText(r, sys), why: okText(r, t) }));

/** What nobody checked of it: the strength of all of it, the parts that are not made yet, and, of a standard that was not read, all. */
export function roofLeft(P) { const api = P.rows.some((r) => r.ref); return [...(api ? [] : [{ id: 'roof-all', clause: null }]), { id: 'roof-plate', clause: api ? '5.10.4.4' : null }, { id: P.frame ? 'roof-frame' : 'roof-none', clause: api ? '5.10.3, 5.10.4' : null }, { id: 'roof-holes', clause: null }, { id: 'roof-frangible', clause: api ? '5.10.2.6' : null }]; }
export function withRoof(res, P) {
  const fails = P.rows.some((r) => r.ok === false); return { ...res, roof: P, open: res.open.flatMap((o) => (o.id === 'roof' ? roofLeft(P).map((x) => ({ ...x, typed: false })) : [o])), summary: { ...res.summary, ...(fails ? { roof: true } : {}) } };
}

/** The weights of the roof that somebody typed for the wind and the earthquake, and those that are made: nothing is changed, it is said. */
export function weightSaid(P, rec) {
  const plate = P.kg + P.kgCap, F = P.frame ?? null, out = [], put = (key, typed, made) => { if (typed !== null && typed !== undefined && made !== null) out.push({ key, typed, made, off: Math.abs(typed - made) > Math.max(1, 0.02 * made) }); };
  if (rec.wind) { put('wind.plate', rec.wind.plate, plate); put('wind.frame', rec.wind.frame, F ? F.carried : null); } if (rec.quake) { put('quake.roof', rec.quake.roof, F ? plate + F.roofKg : plate); put('quake.rest', rec.quake.rest, F ? F.rest : null); } return { all: plate + (F?.kg ?? 0), out };
}
export function weightText(P, rec, t) { const l = weightSaid(P, rec).out.filter((q) => q.off); return l.length ? t(K + 'weights', { list: l.map((q) => t(K + 'weight-row', { what: t('gen.f.tank.' + q.key).replace(/\s*\([^)]*\)\s*$/, ''), typed: Math.round(q.typed), made: Math.round(q.made) })).join('; ') }) : ''; }

export function roofLines(P, rec, t) {
  const sys = rec.units, out = [], put = (id, text) => out.push([id, t(K + 'line.' + id), text]);
  put('slope', `${slopeText(P, t)}; ${t(K + 'rise', { v: len(P.rise, sys) })}`); put('petals', t(K + (P.k > 1 ? 'petals-cut' : 'petals'), { n: P.n, k: P.k, t: plateName(P.t, sys), l: len(P.L, sys), w: len(P.w, sys), lap: small(P.lap, sys) })); put('cap', t(K + 'cap', { d: len(P.cap.d, sys) }));
  const F = P.frame; if (F) {
    const usual = (k) => (F.by[k] === 'usual' ? ' ' + t(K + 'usual') : ''), sq = (w, h) => plateName(h, sys) + ' x ' + len(w, sys) + ' x ' + len(w, sys);
    put('rafters', t(K + 'rafters', { n: F.n, sec: F.sec, l: len(F.L, sys), a: String(Math.round(F.at * 100) / 100) }) + usual('sec')); put('clips', t(K + 'clips', { t: thick(F.ro.t, sys), d: small(F.d, sys) }) + usual('clip')); put('crown', t(K + (F.gus ? 'crown' : 'crown-plain'), { t: plateName(F.crown.t, sys), d: len(2 * F.crown.r, sys), n: F.gus?.n }) + usual('crown'));
    put('column', t(K + 'column', { sec: F.col.sec, l: len(F.col.L, sys) }) + usual('col')); put('foot', t(K + 'foot', { l: sq(F.load.w, F.load.t), w: sq(F.wear.w, F.wear.t), n: F.guide.n, h: len(F.guide.h, sys) })); const L = F.loads && Object.entries(F.loads).filter(([, v]) => v !== null); if (L?.length) put('loads', t(K + 'loads', { list: L.map(([k, v]) => t(K + 'load-row', { what: t(K + 'load.' + k), v })).join(', ') }));
  }
  put('kg', F ? t(K + 'kg', { plate: Math.round(P.kg + P.kgCap), frame: Math.round(F.kg) }) : t(K + 'kg-plates', { plate: Math.round(P.kg + P.kgCap) })); return out;
}

export function roofTables(res, t, ref) {
  const P = res.roof, sys = res.v.units; return [{ title: t(K + 'table'), head: ['what', 'made', 'ask', 'result'].map((k) => t(K + 'col.' + k)).concat(t('aisc.col.ref')), rows: [...roofLines(P, { units: sys }, t).map(([, a, b]) => [a, b, '-', '-', '-']), ...P.rows.map((r) => [roofPart(r, t), madeText(r, sys), askText(r, sys, t), okText(r, t), r.ref ? ref({ clause: r.ref }) : '-'])] }];
}
