/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/cover-words.js — the words for the surfaces of sheets (cover-rec.js) and for the shapes somebody typed (shapes.js). No DOM.
 *
 *   coverName(w, list) → its own name, or what it is and its number: "Roof sheets 2"      shapeName(key, own) → "R-101"
 *   coverWhy(r) → the sentence for what checkCover or patchCover refused                  shapeWhy(r) → … for what checkShape refused
 *   trimName(key, own) → "Flat ridge cap", or the name of an own one        edgeName(edge) → "Ridge"        trimWhy(r) → the sentence for what checkTrimShape refused        trimsSay(list, own) → the trims of a surface in words, for a comparison
 *   sumSays(sum, covers) → what sumUp (place.js) found, in one line        skySays(names) → that the weight of the skylight sheets is not given: only of these marks or surfaces, when others have it; null: of all
 *   problemSays(p, covers) → a problem of a surface (cover-build.js); one of a trim with its edge before it        problemText(p, covers) → without
 *   shapeSays(k, v) → a table of a shape in words, for a comparison: its laps, its gauges, its legs
 *   figureWhy(q) → what compareFigures of shapes.js found                              readWhy(r) → why no shape came out of a drawing (from-dxf.js)
 */
import { t, locale } from '../i18n.js';
import { lenText, lenValue, dimStyle, unitText, LB } from '../dim-style.js';
import { numberOf } from './cover-rec.js';
import { ownTrim, edgeOk } from './trims.js';
import { shapeOf } from './shapes.js';

export const coverName = (w, list = []) => w.name || t('cover.name.' + w.kind, { n: numberOf(w, list) });
export const shapeName = (key, own) => shapeOf(key, own)?.name || t('cover.shape.gone');
export const coverWhy = (r) => t('cover.err.' + r.why, r.why === 'range' ? { ...r.vars, field: t('cover.f.' + r.vars.field) } : r.vars);
export const edgeName = (edge) => t('trim.edge.' + edge);
export const trimName = (key, own) => ownTrim(key, own)?.name || (/^l\d/.test(key) ? t('trim.k.gone') : t('trim.k.' + key));
const trimEdge = (key) => { const m = /^t\.([a-z.]+)\.\d+/i.exec(key || ''); return m && edgeOk(m[1]) ? m[1] : null; };   // of 't.ridge.1'
export const trimWhy = (r) => t('trim.err.' + r.why, r.vars);
export const trimsSay = (list, own) => (!Array.isArray(list) || !list.length ? t('cover.none') : list.map((q) => t('trim.row', { edge: edgeName(q.edge), trim: [trimName(q.trim, own), ...(q.size ? [q.size.map(lenText).join(' + ')] : []), ...(q.t ? [lenText(q.t)] : [])].join(', ') })).join('; ').slice(0, 300));
/** The lengths of a refusal of checkShape; in feet and inches they are said so. */
const LONG = { leg: ['min', 'max'], back: ['max'], wide: ['min', 'max'], cover: ['min', 'max'], pitch: ['min', 'max'], depth: ['min', 'max'], rib: ['max'], coil: ['min', 'max'], sidelap: ['max'], lap: ['max'], maxlen: ['min', 'max'], gauge: ['min', 'max'], stitch: ['min', 'max'], said: ['min', 'max'], printed: ['min', 'max'], total: ['min', 'max'], span: ['min', 'max'] };
const inches = (v) => { const s = lenText(v); return Math.abs(lenValue(s) - v) < 0.3 && lenValue(s) > 0 ? s : Math.round(v / 25.4 * 1000) / 1000 + '"'; };
export const shapeWhy = (r) => (dimStyle().units !== 'ftin' || !LONG[r.why] ? t('cover.shape.err.' + r.why, r.vars) : unitText(t('cover.shape.err.' + r.why, { ...r.vars, ...Object.fromEntries(LONG[r.why].filter((k) => typeof r.vars[k] === 'number').map((k) => [k, inches(r.vars[k])])) })));
const nf = (v) => Number(v).toLocaleString(locale(), { maximumFractionDigits: v % 1 ? 1 : 0 });
const num = (v, d = 0) => Number(v).toLocaleString(locale(), { maximumFractionDigits: d });
export const skySays = (names = null) => (names?.length ? t('sky.noweight.of', { list: names.join(', ') }) : t('sky.noweight'));
export const sumSays = (q, covers = []) => t('cover.sum', { n: q.n, l: num(q.longest) }) + ' ' + (q.weight === null ? t('cover.sum.noweight') : t('cover.sum.weight', { kg: num(q.weight, 1) }) + (q.noSky ? ' ' + skySays(covers.length ? q.noSkyIn?.map((id) => coverName(covers.find((w) => w.id === id) || {}, covers)) : null) : ''));
/** The lengths of a problem, said as the project shows them. */
const SPANS = { reach: ['len', 'max'], short: ['len', 'min'], narrow: ['width', 'need'], lap: ['is', 'min'], longest: ['len', 'max'], seam: ['len', 'max'], spacing: ['is', 'max'], 'trim-reach': ['gap', 'is'] };
export const problemText = (p, covers = []) => unitText(t('cover.prob.' + p.why, p.why === 'twice' || p.why === 'trim-twice' ? { name: coverName(covers.find((w) => w.id === p.vars.other) || {}, covers) } : Object.fromEntries(Object.entries(p.vars || {}).map(([k, v]) => [k, typeof v !== 'number' ? v : dimStyle().units === 'ftin' && SPANS[p.why]?.includes(k) ? lenText(v) : nf(v)]))));
export const problemSays = (p, covers = []) => { const edge = trimEdge(p.key); return p.why.startsWith('trim-') && edge ? t('trim.row', { edge: edgeName(edge), trim: problemText(p, covers) }) : problemText(p, covers); };
/** Problems that are said once, with how many: those of one kind, and of trims those of one edge. */
export const problemKind = (p) => p.why + (p.why.startsWith('trim-') ? '|' + (trimEdge(p.key) || '') : '');
const FOOT = LB * 0.3048;
export const figureWhy = ({ k, is, said, label }) => k === 'kg' && dimStyle().units === 'ftin' ? t('cover.fig.lb', { label, is: String(Math.round(is * FOOT * 100) / 100), said: String(Math.round(said * FOOT * 100) / 100) }) : t('cover.fig.' + k, k === 'kg' ? { label, is: String(Math.round(is * 100) / 100), said: String(said) } : { is: lenText(is), said: lenText(said) });
export const readWhy = (r) => (r.why === 'read' ? t('bg.err.' + r.vars.key, r.vars.fills) : ['units', 'none', 'many', 'branch', 'closed'].includes(r.why) ? t('cover.dxf.' + r.why, r.vars) : shapeWhy(r));
const TABLES = { laps: (q) => t('cover.lap.row', { p: q.from, d: lenText(q.lap) }), gauges: (q) => t(q.t === undefined ? 'cover.gauge.kg' : q.kg ? 'cover.gauge.row' : 'cover.gauge.bare', { label: q.label, t: q.t, kg: q.kg }) + (q.span ? ' ' + t('cover.gauge.span', { d: lenText(q.span) }) : '') };
export const shapeSays = (k, v) => (!Array.isArray(v) || !v.length ? t('cover.none') : k === 'legs' ? t('cover.legs.n', { n: v.length }) : TABLES[k] ? v.map(TABLES[k]).join(', ').slice(0, 200) : '');
