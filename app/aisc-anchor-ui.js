/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc-anchor-ui.js — what the panel of the strength check asks and shows of the concrete round anchors (app/anchor/): the code's edition, the concrete, how the rods end, how the shear
 * goes down, anchor reinforcement, an earthquake, a maker's report; the sketch of what breaks out and the forces of each rod; the button that proposes sizes.
 *
 *   ancFields({ anc, put, field, numIn, textIn, selectIn, set, t, base, typedOnly }) → node      put(patch): writes the changed `anc` (null fields go away); base: a base plate's own questions
 *   ancStart({ onclick, t }) → node            the button that starts the concrete check, with what it is
 *   ancPicture(a, { t, set }) → node           a: checkCases' `anchor`
 *   ancButtons({ conn, res, state, edit, print, t }) → [node]
 */
import { el } from './ui-util.js';
import { cleanAnc, cleanSites, SIDES } from './anchor/rec.js';
import { ancWord } from './anchor/words.js';
import { anchorSketch, rodRows } from './anchor/sketch.js';
import { proposeAnchors, asksAnchors } from './anchor/propose.js';
import { allParams } from './conn-kinds.js';
import { paramLabel } from './connections.js';
import { lenText } from './dim-style.js';
import { sameThing } from './cmp-diff.js';
import { BAR_SETS } from './rebar.js';
import { show, unitName, toShown, fromShown, typedName, lsText, placeText, ratioText } from './aisc/report.js';

const svg = (tag, a = {}) => { const q = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(a)) q.setAttribute(k, String(v)); return q; };
const LEN = { us: 25.4, si: 1 }, tidy = (v) => Math.round(v * 1000) / 1000;
export const ancStart = ({ onclick, t }) => el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'data-anc-start': '', title: t('anc.start.title'), onclick }, t('anc.start')));

export function ancFields({ anc, put: save, field, numIn, textIn, selectIn, set, t, base = true, typedOnly = false, shear = base, site = null }) {
  const clean = site ? (v) => cleanSites({ floor: v }).floor : cleanAnc, put = (patch) => save(clean({ ...anc, ...patch })), k = LEN[set] || 1, u = unitName('mm', set), stress = typedName('stress', set), force = typedName('force', set);
  const shown = (v, kind) => (v === undefined ? NaN : kind === 'len' ? tidy(v / k) : kind === 'num' ? v : tidy(toShown(v, kind, set))), read = (x, kind) => (!Number.isFinite(x) ? undefined : kind === 'len' ? x * k : kind === 'num' ? x : fromShown(x, kind, set)), unit = (kind) => (kind === 'len' ? u : kind === 'stress' ? stress : kind === 'force' ? force : '');
  const box = (key, kind, v, go) => field(t('anc.f.' + key, { u: unit(kind) }), numIn(shown(v, kind), (x) => go(read(x, kind)), { min: 0, empty: true })), pick = (key, list, v, go) => field(t('anc.f.' + key), selectIn(list.map((x) => [x, ancWord(t, key, x)]), v, go)), yes = (key) => pick(key, ['no', 'yes'], anc[key] ? 'yes' : 'no', (v) => put({ [key]: v === 'yes' }));
  const root = el('fieldset', { className: 'dc-aisc-case', 'data-anc': site || '' }, el('legend', {}, t(site ? 'anc.site.' + site : 'anc.title'))), grid = () => root.appendChild(el('div', { className: 'dc-props' })), sub = (key) => root.append(el('p', { className: 'dc-sub' }, t('anc.sub.' + key)));
  root.append(el('p', { className: 'dc-note' }, t('anc.note')));
  let g = grid(); g.append(...pick('ed', ['19', '25'], anc.ed || '19', (ed) => put({ ed })));
  sub('concrete'); g = grid();
  if (site) { for (const x of ['ex', 'ey', 'ha', 'cover']) g.append(...box(x, 'len', anc[x], (v) => put({ [x]: v }))); }
  if (!typedOnly && !site) g.append(...pick('from', ['foot', 'typed'], anc.from || 'foot', (from) => put({ from })));
  if (!site) g.append(...box(typedOnly ? 'fc.wall' : 'fc', 'stress', anc.fc, (fc) => put({ fc })));
  if (!site && (typedOnly || anc.from === 'typed')) { for (const s of SIDES) g.append(...box('edge.' + s + (typedOnly ? '.wall' : ''), 'len', anc.edges?.[s], (v) => put({ edges: { ...anc.edges, [s]: v } }))); g.append(...box('ha', 'len', anc.ha, (ha) => put({ ha })), ...box('cover', 'len', anc.cover, (cover) => put({ cover }))); }
  g.append(...pick('cracked', ['yes', 'no'], anc.un ? 'no' : 'yes', (v) => put({ un: v === 'no' })), ...field(t('anc.f.lam'), selectIn([['1', t('anc.f.lam.1')], ['0.85', t('anc.f.lam.85')], ['0.75', t('anc.f.lam.75')]], String(anc.lam || 1), (v) => put({ lam: Number(v) }))));
  g.append(...yes('supN'), ...yes('supV'), ...pick('bar', ['0', '1', '2'], String(anc.bar || 0), (v) => put({ bar: Number(v) }))); if (anc.ed === '25') g.append(...yes('red'));
  if (base || site) {
    sub('rods'); g = grid(); g.append(...pick('end', ['nut', 'hook', 'post'], anc.end || 'nut', (v) => put({ end: v })));
    if (anc.end === 'hook') g.append(...box('eh', 'len', anc.eh, (eh) => put({ eh })));
    if (!anc.end) g.append(...box('wash-side', 'len', anc.wash?.side, (side) => put({ wash: side ? { t: anc.wash?.t || 10, side } : null })), ...(anc.wash ? box('wash-t', 'len', anc.wash.t, (x) => put({ wash: { ...anc.wash, t: x } })) : []));
    if (anc.end !== 'post' && base) g.append(...box('tip', 'len', anc.tip, (tip) => put({ tip }))); if (base) g.append(...yes('torq'));
    if (anc.end === 'post') { root.append(el('p', { className: 'dc-note' }, t('anc.post.note'))); g = grid(); const P = anc.post || {}, pp = (x) => put({ post: { ...P, ...x } }); g.append(...field(t('anc.f.p-name'), textIn(P.name || '', (name) => pp({ name }), { max: 60 })), ...field(t('anc.f.p-cat'), selectIn(['', '1', '2', '3'].map((x) => [x, x || t('anc.f.unsaid')]), String(P.cat || ''), (v) => pp({ cat: Number(v) || undefined })))); for (const [key, kind] of [['np', 'force'], ['nsa', 'force'], ['vsa', 'force'], ['kc', 'num'], ['cac', 'len'], ['smin', 'len'], ['camin', 'len'], ['hmin', 'len']]) g.append(...box('p-' + key, kind, P[key], (v) => pp({ [key]: v }))); }
  }
  if (shear) { sub('shear'); g = grid(); g.append(...pick('shear', ['none', 'friction', 'lug', 'rods', 'embed'], anc.shear || 'none', (v) => put({ shear: v }))); if (anc.shear === 'rods') g.append(...yes('tight')); }
  if (!site) { sub('bars'); g = grid(); } const bar = (key, list) => { const b = anc[key]; g.append(...pick(key, ['no', 'yes'], b ? 'yes' : 'no', (v) => put({ [key]: v === 'yes' ? { bar: '#5', legs: 4, fy: 420 } : null }))); if (!b) return; const pb = (x) => put({ [key]: { ...b, ...x } }); g.append(...field(t('anc.f.bar-size'), selectIn([...BAR_SETS.astm, ...BAR_SETS.bs].map((x) => [x, x]), b.bar || '#5', (v) => pb({ bar: v })))); for (const [f, kind] of list) g.append(...box('bar-' + f, kind, b[f], (v) => pb({ [f]: v }))); };
  if (!site) bar('barN', [['legs', 'num'], ['at', 'len'], ['top', 'len'], ['deep', 'len'], ['fy', 'stress']]); if (base ? anc.shear === 'rods' : !site) bar('barV', [['legs', 'num'], ['long', 'len'], ['fy', 'stress']]);
  sub('seis'); g = grid(); g.append(...pick('seis', ['no', 'yes'], anc.seis ? 'yes' : 'no', (v) => put({ seis: v === 'yes' ? {} : null })));
  if (anc.seis) { const ps = (x) => put({ seis: { ...anc.seis, ...x } }); g.append(...pick('seis-n', ['none', 'a', 'b', 'c', 'd'], anc.seis.N || 'none', (N) => ps({ N })), ...pick('seis-v', ['none', 'a', 'b', 'c'], anc.seis.V || 'none', (V) => ps({ V }))); if (anc.seis.N === 'a') g.append(...box('stretch', 'len', anc.seis.stretch, (stretch) => ps({ stretch }))); }
  root.append(el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'data-anc-stop': '', onclick: () => save(null) }, t(site ? 'anc.site.stop' : 'anc.stop'))));
  return root;
}

const lenOf = (set) => (v) => show(v, 'mm', set) + ' ' + unitName('mm', set), forceOf = (set) => (v) => show(v, 'N', set) + ' ' + unitName('N', set);
export const sketchTools = (t, set) => ({ len: lenOf(set), force: forceOf(set), t });
export function ancPicture(a, { t, set }) {
  if (!a?.rods?.length) return null;
  const k = anchorSketch(a, sketchTools(t, set)), pad = Math.max(k.w, k.h) * 0.03, size = Math.max(k.w, k.h) / 32, Y = (y) => Math.round((k.h - y) * 10) / 10, fig = svg('svg', { class: 'dc-anc-svg', role: 'img', 'aria-label': t('anc.pic'), viewBox: [-pad, -pad, k.w + 2 * pad, k.h + 2 * pad].map((v) => Math.round(v)).join(' ') });
  for (const [x0, y0, x1, y1, c] of k.lines) fig.append(svg('line', { x1: Math.round(x0 * 10) / 10, y1: Y(y0), x2: Math.round(x1 * 10) / 10, y2: Y(y1), class: 'dc-anc-' + c, 'vector-effect': 'non-scaling-stroke' }));
  for (const [x, y, s, left] of k.texts) { const n = svg('text', { ...(left ? { 'text-anchor': 'end' } : {}), x: Math.round(x), y: Y(y), 'font-size': Math.round(size), class: 'dc-sc-text dc-sc-halo' }); n.textContent = s; fig.append(n); }
  const rows = rodRows(a), f = forceOf(set), l = lenOf(set);
  return el('div', { 'data-anc-pic': '' }, el('figure', { className: 'dc-plant-fig' }, el('figcaption', { className: 'dc-note' }, t('anc.pic.note') + (a.caseName ? ' ' + t('aisc.sum.case', { name: a.caseName }) : '')), fig),
    el('details', { className: 'dc-aisc-assume' }, el('summary', {}, t('anc.rods')), el('div', { className: 'dc-joint-scroll' }, el('table', { className: 'dc-table fa-table dc-joint-table', 'data-anc-rods': '' }, el('thead', {}, el('tr', {}, ...rodHead(t).map((h) => el('th', { scope: 'col' }, h)))), el('tbody', {}, ...rows.map((r) => el('tr', {}, ...[String(r.n), l(r.x), l(r.y), f(r.N), f(r.V)].map((s) => el('td', { className: 'dc-num-cell' }, s)))))))));
}
export const rodHead = (t) => ['n', 'x', 'y', 't', 'v'].map((k) => t('anc.rod.' + k));

const sizeWord = (k, v) => (k === 'emRows' || k === 'emCols' ? String(v) : lenText(v));
let last = null;   // the last proposal, for its connection: said as long as the connection stays as it was left
export function ancButtons({ conn, res, state, edit, print, t }) {
  const out = [], go = () => {
    const r = proposeAnchors(state, conn); if (r.why) return print(t('anc.size.' + r.why)); const at = allParams(conn), list = Object.entries(r.params).map(([k, v]) => paramLabel(conn.type, k) + ' ' + sizeWord(k, at[k]) + ' → ' + sizeWord(k, v)), names = [...new Set(r.left.map((q) => lsText(q, t) + ', ' + placeText(q, t) + ' (' + ratioText(q.ratio) + ')'))].join('; '), end = names ? t('anc.size.left', { list: names }) : t('anc.size.ok');
    if (!list.length) return print(t('anc.size.same') + ' ' + end); const said = t('anc.size.done', { list: list.join('; ') }) + ' ' + end, was = last; last = { id: conn.id, params: { ...at, ...r.params }, said };
    if (edit(t('anc.size.undo'), (tx) => tx.updateConnection(conn.id, r.params)) === null) last = was; else print(said);
  };
  if (['baseplate', 'embed'].includes(conn.type) && conn.design?.anc && asksAnchors(res)) out.push(el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'data-anc-size': '', title: t('anc.size.title'), onclick: go }, t('anc.size')));
  if (last?.id === conn.id && sameThing(last.params, allParams(conn))) out.push(el('p', { className: 'dc-note', 'data-anc-sized': '' }, last.said));
  return out;
}
