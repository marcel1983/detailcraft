/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/cover-words.js — the words for the surfaces of sheets (cover-rec.js) and for the shapes somebody typed (shapes.js). No DOM.
 *
 *   coverName(w, list) → its own name, or what it is and its number: "Roof sheets 2"      shapeName(key, own) → "R-101"
 *   coverWhy(r) → the sentence for what checkCover or patchCover refused                  shapeWhy(r) → … for what checkShape refused
 *   trimName(key, own) → "Flat ridge cap", or the name of an own one        edgeName(edge) → "Ridge"        trimWhy(r) → the sentence for what checkTrimShape refused        trimsSay(list, own) → the trims of a surface in words, for a comparison
 *   drainName(r) → "Box 150 x 150 x 125": a gutter of drains.js in words; drainsSay(list, left) → the gutters of a surface, for a comparison; left(edge) → where the left end of its gutter is, in the axis of the surface, or null: then it is not said where its downspouts are; drainWhy(r) → the sentence for what checkDrain refused        drainField(k) → the name of a field of its record
 *   sumSays(sum, covers) → what sumUp (place.js) found, in one line        skySays(names) → that the weight of the skylight sheets is not given: only of these marks or surfaces, when others have it; null: of all
 *   problemSays(p, covers, of) → a problem of a surface (cover-build.js); one of a trim, a gutter or a downspout with its edge before it        problemText(p, covers, of) → without        of(member id) → what a member is called
 *   shapeSays(k, v) → a table of a shape in words, for a comparison: its laps, its gauges, its legs
 *   fastenerText(v) → a fastener of a deck in words: FASTENERS are kept as codes        spanText(v) → a length with its unit
 *   edgeText({ edge, hole }) → an edge of a slab in words        overText(over) → how far the slab goes past the steel there, two when the beam is not parallel        gaugeText(gauge) → "12 ga"; of none: by an engineer        stopName(q) → "Pour stop 12 ga"
 *   figureWhy(q) → what compareFigures of shapes.js found                              readWhy(r) → why no shape came out of a drawing (from-dxf.js)
 */
import { t, locale } from '../i18n.js';
import { STOP } from './stop-rec.js';
import { lenText, tenthText, lenValue, dimStyle, unitText, LB } from '../dim-style.js';
import { numberOf } from './cover-rec.js';
import { ownTrim, edgeOk } from './trims.js';
import { shapeOf } from './shapes.js';
import { EDGES, sizesOf, pipeOf } from './drains.js';

export const coverName = (w, list = []) => w.name || t('cover.name.' + w.kind + (w.kind === 'deck' && (w.on?.steel || w.on?.gen) ? '.roof' : ''), { n: numberOf(w, list) });
export const shapeName = (key, own) => shapeOf(key, own)?.name || t('cover.shape.gone');
export const coverWhy = (r) => (r.why === 'deck-low' ? t('cover.f.low') + ': ' : '') + (r.why === 'drain' ? drainWhy({ why: r.vars.is, vars: r.vars }) : t('cover.err.' + r.why, r.why === 'deck-low' || r.why === 'deck-places' ? Object.fromEntries(Object.entries(r.vars || {}).map(([k, v]) => [k, spanText(v)])) : r.why === 'range' ? { ...r.vars, field: t('cover.f.' + r.vars.field) } : r.vars));
export const edgeName = (edge) => t('trim.edge.' + edge);
export const trimName = (key, own) => ownTrim(key, own)?.name || (/^l\d/.test(key) ? t('trim.k.gone') : t('trim.k.' + key));
const atEdge = (key) => { const m = /^([tgd])\.([a-z.]+)\.\d+(?:\.(\d+))?/i.exec(key || ''); return m && (m[1] === 't' ? edgeOk(m[2]) : EDGES.includes(m[2])) ? { of: m[1], edge: m[2], n: m[1] === 'd' ? m[3] : null } : null; };   // of 't.ridge.1', 'g.eave.1', 'd.eave.1.2'
export const WET = /^(gut|down)-/;   // what is said of gutters and downspouts
export const trimWhy = (r) => t('trim.err.' + r.why, r.vars);
export const trimsSay = (list, own) => (!Array.isArray(list) || !list.length ? t('cover.none') : list.map((q) => t('trim.row', { edge: edgeName(q.edge), trim: [trimName(q.trim, own), ...(q.size ? [q.size.map(lenText).join(' + ')] : []), ...(q.t ? [lenText(q.t)] : [])].join(', ') })).join('; ').slice(0, 300));
const by = (l) => l.map(lenText).join(' x ');
export const drainField = (k) => { const d = /^downs(?:\.(\d+))?/.exec(k), p = k.startsWith('pipe.') ? k.slice(5) : null; return d ? (d[1] ? t('drain.row.down', { n: d[1] }) : t('drain.downs')) : p ? t('drain.row.pipe', { what: t('drain.f.' + (['a', 'b', 'form', 'every', 'up', 'angle'].includes(p) ? 'pipe.' + p : p)) }) : t('drain.f.' + k); };
const SIZED = (k) => !/^(rain|fall)|angle$/.test(k || '');   // not a length: the rain, the fall, an angle
export const drainWhy = ({ why, vars: v = {} }) => { const field = v.field ? drainField(v.field) : '', say = (x) => (typeof x !== 'number' ? '' : SIZED(v.field) && dimStyle().units === 'ftin' ? inches(x) : nf(x) + (SIZED(v.field) ? ' mm' : '')); return t('drain.err.' + why, { ...v, field, min: say(v.min), max: why === 'many' ? v.max : say(v.max) }); };
export const drainName = (r) => { if (r.form === 'none') return t('drain.none'); const s = sizesOf(r); return t('drain.form.' + r.form) + ' ' + by(r.form === 'half' ? [s.w, ...(s.back ? [s.back] : [])] : r.edge === 'valley' ? [s.w, s.back] : [s.w, s.back, s.front]); };
export const pipeName = (p) => t('drain.pipe.' + p.form) + ' ' + by(p.form === 'round' ? [p.a] : [p.a, p.b]);
/** What one says of itself, the sizes first. What is the same in both is not told apart: then there is only that something is other. */
function drainSays(r, left) {
  const ft = dimStyle().units === 'ftin', from = r.downs?.length ? left?.(r.edge) ?? null : null, per = (k, v, by, d) => t('drain.say', { what: t('drain.f.' + k), v: num(v / by, d) });
  const say = (k, v) => t('drain.say', { what: drainField(k), v }), own = (o, path) => [...['t', 'stock', 'lap', 'every', 'up'].filter((k) => o[k] !== undefined).map((k) => say(path + k, k !== 't' ? lenText(o[k]) : dimStyle().units === 'ftin' ? inches(o[k]) : num(o[k], 3))), ...['label', 'finish', 'colour'].filter((k) => o[k]).map((k) => say(path + k, o[k]))];
  return [drainName(r), ...(r.form === 'none' ? [] : [...['lip', 'foot', 'part', 'apart'].filter((k) => r[k] !== undefined).map((k) => say(k, lenText(r[k]))), ...own(r, ''), ...(r.fall ? [ft ? per('fall.ft', r.fall, 25.4 / 3.048, 3) : say('fall', num(r.fall, 2))] : []), ...(r.high ? [say('high', t('drain.high.' + r.high))] : []), ...(r.pipe ? [pipeName(pipeOf(r)), ...own(r.pipe, 'pipe.'), ...(r.pipe.angle ? [say('pipe.angle', num(r.pipe.angle, 1) + '°')] : [])] : []), ...(r.downs ? [t('drain.say.downs', { n: r.downs.length }) + (from !== null ? ' (' + t('drain.from', { d: r.downs.slice(0, 8).map((d) => lenText(d.u - from)).join('; ') }) + ')' : '')] : []), ...(r.rain ? [ft ? per('rain.i.in', r.rain.i, 25.4, 2) : say('rain.i', num(r.rain.i, 1))] : [])])].join(', ');
}
export const drainsSay = (list, left = null) => (!Array.isArray(list) || !list.length ? t('cover.none') : list.map((r) => t('trim.row', { edge: t('drain.edge.' + r.edge), trim: drainSays(r, left) })).join('; ').slice(0, 800));
/** The lengths of a refusal of checkShape; in feet and inches they are said so. */
const LONG = { leg: ['min', 'max'], back: ['max'], wide: ['min', 'max'], cover: ['min', 'max'], pitch: ['min', 'max'], depth: ['min', 'max'], rib: ['max'], coil: ['min', 'max'], sidelap: ['max'], lap: ['max'], maxlen: ['min', 'max'], gauge: ['min', 'max'], stitch: ['min', 'max'], said: ['min', 'max'], printed: ['min', 'max'], total: ['min', 'max'], span: ['min', 'max'] };
const inches = (v) => { const s = lenText(v); return Math.abs(lenValue(s) - v) < 0.3 && lenValue(s) > 0 ? s : Math.round(v / 25.4 * 1000) / 1000 + '"'; };
export const shapeWhy = (r) => (dimStyle().units !== 'ftin' || !LONG[r.why] ? t('cover.shape.err.' + r.why, r.vars) : unitText(t('cover.shape.err.' + r.why, { ...r.vars, ...Object.fromEntries(LONG[r.why].filter((k) => typeof r.vars[k] === 'number').map((k) => [k, inches(r.vars[k])])) })));
const nf = (v) => Number(v).toLocaleString(locale(), { maximumFractionDigits: v % 1 ? 1 : 0 });
const num = (v, d = 0) => Number(v).toLocaleString(locale(), { maximumFractionDigits: d });
export const skySays = (names = null) => (names?.length ? t('sky.noweight.of', { list: names.join(', ') }) : t('sky.noweight'));
export const sumSays = (q, covers = []) => t('cover.sum', { n: q.n, l: num(q.longest) }) + ' ' + (q.weight === null ? t('cover.sum.noweight') : t('cover.sum.weight', { kg: num(q.weight, 1) }) + (q.noSky ? ' ' + skySays(covers.length ? q.noSkyIn?.map((id) => coverName(covers.find((w) => w.id === id) || {}, covers)) : null) : ''));
/** A length with its unit. */
export const spanText = (v) => (dimStyle().units === 'ftin' ? inches(v) : nf(v) + ' mm');
/** The fasteners of steel deck that the panel offers are kept as codes, so that they are said in the language of the page; any other is what somebody typed. */
export const FASTENERS = Object.freeze({ support: ['weld', 'screw', 'pin'], side: ['screw', 'punch', 'weld'] });
export const fastenerText = (v) => (['weld', 'screw', 'pin', 'punch'].includes(v) ? t('deck.fix.' + v) : v || '');
/** What of a deck is a list, in words, for a comparison: its places, its joints moved by hand, what is done at its openings. */
const stopSays = (q) => [q.x === undefined ? (/^c/.test(q.edge) ? edgeText(q) : t('stop.f.' + q.edge)) : q.side === undefined ? t('stop.edge.one') : t('stop.edge.side', { side: q.side + 1 }), t('stop.kind.' + (q.kind || 'sheet')), ...(q.gauge ? [gaugeText(q.gauge)] : []), ...[['over', 'deck.plan.edge.over'], ['leg', 'cover.f.leg'], ['lip', 'cover.f.lip'], ['stock', 'cover.f.stopStock']].filter(([k]) => q[k] !== undefined).map(([k, w]) => (k === 'over' ? t(w, { d: spanText(q[k]) }) : t(w) + ' ' + spanText(q[k]))), ...(q.weld ? [t('stop.weld', { len: spanText(q.weld.len ?? STOP.weldLen), every: spanText(q.weld.every ?? STOP.weldEvery) }) + (q.weld.size ? ', ' + t('cover.f.weldSize') + ' ' + spanText(q.weld.size) : '')] : []), ...(q.finish ? [q.finish] : [])].join(', ');
export const deckSays = (k, v) => (k === 'deck.stops' ? (v || []).map(stopSays).join('; ') : k === 'deck.places' ? (v || []).map(lenText).join('; ') : k === 'deck.cuts' ? Object.values(v || {}).flat().map(lenText).join('; ') : (v || []).map((q) => [q.treat ? t('deck.treat.' + q.treat) : '', q.note].filter(Boolean).join(', ')).join('; ')).slice(0, 300) || t('cover.none');
export const edgeText = ({ edge, hole }) => { const q = /^h(\d+)\.(\d)$/.exec(edge), h = hole || (q && { n: Number(q[1]), side: Number(q[2]) }); return h ? t('stop.edge.open', { n: h.n + 1, side: h.side + 1 }) : t('stop.edge', { n: Number(edge.slice(1)) + 1 }); };
export const overText = (over) => (!over ? t('cover.none') : over[1] - over[0] > 1 ? over.map((v) => tenthText(v)).join(' – ') : tenthText(over[1]));
export const stopName = (q) => t('stop.kind.sheet') + (q.gauge ? ' ' + gaugeText(q.gauge) : '');
export const gaugeText = (gauge) => (gauge ? (/^\d+$/.test(gauge) ? t('stop.gauge', { g: gauge }) : gauge) : t('stop.engineer'));
const DECKS = { d: 1, is: 1, min: 1, len: 1, w: 1 };
/** of: what a member or a slab is called. */
function deckVars({ vars: v = {} }, covers, of) {
  const out = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, DECKS[k] && typeof x === 'number' ? spanText(x) : x])); if (v.ids) out.list = [...new Set(v.ids.map((id) => of(id) || '?'))].join(', ') + (v.n > v.ids.length ? ', …' : '');
  if (v.other) out.name = coverName(covers.find((w) => w.id === v.other) || {}, covers); if (v.slab) out.name = of(v.slab) || t('rc.kind.slab'); if (v.edge) out.edge = edgeText(v); return out;
}
/** The lengths of a problem, said as the project shows them. */
const SPANS = { reach: ['len', 'max'], short: ['len', 'min'], narrow: ['width', 'need'], lap: ['is', 'min'], longest: ['len', 'max'], seam: ['len', 'max'], spacing: ['is', 'max'], 'trim-reach': ['gap', 'is'], 'trim-valley-open': ['to'], 'gut-miss': ['gap'], 'gut-short': ['gap', 'over'], 'down-out': ['d'], 'gut-fall': ['d'], 'down-far': ['l', 'most'], 'down-low': ['l'] };
export const problemText = (p, covers = [], of = (id) => id) => p.why === 'stop-thin' ? t('cover.prob.stop-thin', { is: gaugeText(p.vars.is), min: gaugeText(p.vars.min) }) : /^(deck|stop)-/.test(p.why) ? t('cover.prob.' + p.why, deckVars(p, covers, of)) : unitText(t('cover.prob.' + p.why, WET.test(p.why) && p.vars?.part ? { part: of(p.vars.part) } : p.why === 'gut-twice' || p.why === 'down-roof' ? { other: coverName(covers.find((w) => w.id === p.vars.other) || {}, covers) } : p.why === 'twice' || p.why === 'trim-twice' ? { name: coverName(covers.find((w) => w.id === p.vars.other) || {}, covers) } : Object.fromEntries(Object.entries(p.vars || {}).map(([k, v]) => [k, typeof v !== 'number' ? v : dimStyle().units === 'ftin' && SPANS[p.why]?.includes(k) ? lenText(v) : nf(v)]))));
export const problemSays = (p, covers = [], of) => { const e = atEdge(p.key), said = problemText(p, covers, of); return !e || !(p.why.startsWith('trim-') || WET.test(p.why)) ? said : t('trim.row', { edge: e.of === 't' ? edgeName(e.edge) : t('drain.edge.' + e.edge) + (e.n ? ', ' + t('drain.row.down', { n: e.n }) : ''), trim: said }); };
/** Problems that are said once, with how many: those of one kind, and of trims and gutters those of one edge. */
export const problemKind = (p) => p.why + (p.why === 'deck-in' || p.why === 'deck-gap' ? '|' + p.vars?.d : p.why === 'deck-hang' ? '|' + p.vars?.len : /^stop-(beam|deck)$/.test(p.why) ? '|' + p.vars?.edge : '') + (p.why.startsWith('trim-') || WET.test(p.why) ? '|' + (atEdge(p.key)?.edge || '') : '');
const FOOT = LB * 0.3048;
export const figureWhy = ({ k, is, said, label }) => k === 'kg' && dimStyle().units === 'ftin' ? t('cover.fig.lb', { label, is: String(Math.round(is * FOOT * 100) / 100), said: String(Math.round(said * FOOT * 100) / 100) }) : t('cover.fig.' + k, k === 'kg' ? { label, is: String(Math.round(is * 100) / 100), said: String(said) } : { is: lenText(is), said: lenText(said) });
export const readWhy = (r) => (r.why === 'read' ? t('bg.err.' + r.vars.key, r.vars.fills) : ['units', 'none', 'many', 'branch', 'closed'].includes(r.why) ? t('cover.dxf.' + r.why, r.vars) : shapeWhy(r));
const TABLES = { laps: (q) => t('cover.lap.row', { p: q.from, d: lenText(q.lap) }), gauges: (q) => t(q.t === undefined ? 'cover.gauge.kg' : q.kg ? 'cover.gauge.row' : 'cover.gauge.bare', { label: q.label, t: q.t, kg: q.kg }) + (q.span ? ' ' + t('cover.gauge.span', { d: lenText(q.span) }) : '') };
export const shapeSays = (k, v) => (!Array.isArray(v) || !v.length ? t('cover.none') : k === 'legs' ? t('cover.legs.n', { n: v.length }) : TABLES[k] ? v.map(TABLES[k]).join(', ').slice(0, 200) : '');
