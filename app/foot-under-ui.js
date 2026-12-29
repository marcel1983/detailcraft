/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foot-under-ui.js — «Footings under columns» in the window of forms (gen-ui.js): sizes for each group of columns, a plan of what they give, what does not fit, and all of them in one step
 * (foot-under.js).
 *   footPanel(ctx, { state, some, q, always, heard }) → { fields, right, wanted, show, … }      its fields and its plan, also a step of the whole building (gen-ui.js)
 *   footUnderView({ ST, print, edit, field, numIn, selectIn, textIn, selected, body, back, close })      fills `body`
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { commitBoxes } from './num-box.js';
import { lenText } from './dim-style.js';
import { BAR_SETS, BARS, barLabel } from './rebar.js';
import { spotOf } from './foot-rec.js';
import { footCols, footGroups, groupStart, commonStart, putFootings, tryFootings, COMMON } from './foot-under.js';

const svg = (tag, at = {}) => { const q = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(at)) q.setAttribute(k, String(v)); return q; };
/** What is asked and what it gives, without a window. state(): the model as it will be; some: the columns chosen, or null; q: sizes kept from before; heard(T): after each try. */
export function footPanel({ ST, field, numIn, selectIn, textIn }, { state, some = null, q: kept = null, always = false, heard = () => {} }) {
  const { cols, bare } = footCols(state(), some), groups = footGroups(cols), own = groups.reduce((n, g) => n + g.own, 0), shared = groups.reduce((n, g) => n + g.shared, 0);
  const q = { ids: some, common: kept?.common || commonStart(groups), again: kept?.again ?? always, off: kept?.off || new Set(), groups: { ...kept?.groups } }; 
  // step by step: what the sizes were before they were touched, and who is in each group by its key in the form, so that a group whose section changed keeps what was asked of it
  const tags = new Map(cols.map((c) => [c.id, c.m.gen || c.id])), where = kept?.where || new Map(), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  q.from = always ? { groups: { ...kept?.from?.groups }, common: kept?.from?.common || { ...q.common } } : null; q.where = where; q.skip = kept?.skip || null;
  for (const g of groups) {
    if (!q.groups[g.key]) {
      const was = always && g.ids.map((id) => where.get(tags.get(id))).find((k) => k && q.groups[k]), start = groupStart(g), asked = was && q.from.groups[was] && !same(q.groups[was], q.from.groups[was]);
      q.groups[g.key] = asked ? { ...start, ...Object.fromEntries(Object.entries(q.groups[was]).filter(([k, v]) => v !== q.from.groups[was][k])) } : start;
      if (was && q.off.has(was)) q.off.add(g.key); if (q.from) q.from.groups[g.key] = start;
      if (always && q.skip && g.ids.every((id) => q.skip.has(tags.get(id)))) q.off.add(g.key);
    }
    for (const id of g.ids) where.set(tags.get(id), g.key);
  }
  const off = q.off, wanted = () => ({ ...q, groups: Object.fromEntries(Object.entries(q.groups).filter(([k]) => !off.has(k))) });
  const fig = svg('svg', { class: 'dc-gen-svg dc-fu-svg', role: 'img', 'aria-label': tr('fu.plan') }), msgs = el('ul', { className: 'dc-msgs', dataset: { fuMsgs: '' }, 'aria-live': 'polite' });
  const box = (o, k, lo, hi) => { const i = numIn(o[k], (v) => { o[k] = v; soon(); }, { min: lo, max: hi }); i.dataset.fuField = k; return i; };
  const tick = (label, on, go2, data) => { const c = el('input', { type: 'checkbox', checked: on, dataset: data }); c.addEventListener('change', () => go2(c.checked)); return el('label', { className: 'dc-tick' }, c, ' ', label); };
  const bars = (o, k) => { const opt = (b) => [b, barLabel(b, ST.settings?.barNames) + ' (' + Math.round(BARS.get(b).db * 10) / 10 + ' mm)'], s = selectIn([...BAR_SETS.astm, ...BAR_SETS.bs].map(opt), o[k], (v) => { o[k] = v; soon(); }); s.dataset.fuField = k; return s; };

  const group = (g, i) => {
    const z = q.groups[g.key], out = el('details', { className: 'dc-fold', open: i < 3, dataset: { fuGroup: g.key } }, el('summary', {}, tr('fu.group', { l: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i] || i + 1, n: g.ids.length, profile: g.profile })));
    const peds = ['w', 'd', 'h'].map((k) => [k, box(z, k, ...(k === 'h' ? [100, 20000] : [150, 10000]))]), dim = () => { for (const [, n] of peds) n.disabled = !z.ped; }; dim();
    out.append(el('p', { className: 'dc-note' }, g.plate ? tr('fu.plate', { l: lenText(g.plate.L), w: lenText(g.plate.W) }) : tr('fu.plate.none')), tick(tr('fu.with'), !off.has(g.key), (v) => { if (v) { off.delete(g.key); for (const id of g.ids) q.skip?.delete(tags.get(id)); } else off.add(g.key); soon(); }, { fuWith: g.key }),
      el('div', { className: 'dc-props' }, ...field(tr('fu.f.L'), box(z, 'L', 300, 50000)), ...field(tr('fu.f.B'), box(z, 'B', 300, 50000)), ...field(tr('fu.f.H'), box(z, 'H', 150, 10000))), tick(tr('fu.f.ped'), z.ped, (v) => { z.ped = v; dim(); soon(); }, { fuPed: g.key }),
      el('div', { className: 'dc-props' }, ...peds.flatMap(([k, n]) => field(tr('fu.f.' + k), n))));
    return out;
  };
  const conc = textIn(q.common.concrete, (v) => { q.common.concrete = String(v).trim() || COMMON.concrete; soon(); }, { max: 30 }); conc.dataset.fuField = 'concrete';
  const fields = el('div', { className: 'dc-plant-fields' }, ...groups.map(group),
    el('details', { className: 'dc-fold', open: false, dataset: { fuGroup: '' } }, el('summary', {}, tr('fu.common')), el('div', { className: 'dc-props' }, ...field(tr('fu.f.concrete'), conc), ...field(tr('fu.f.bar'), bars(q.common, 'bar')), ...field(tr('fu.f.s'), box(q.common, 's', 50, 1000)), ...field(tr('fu.f.long'), bars(q.common, 'long')), ...field(tr('fu.f.tie'), bars(q.common, 'tie')), ...field(tr('fu.f.tieS'), box(q.common, 'tieS', 40, 1000))), el('p', { className: 'dc-note' }, tr('fu.common.note'))),
    ...(own && !always ? [tick(tr('fu.again', { n: own }), q.again, (v) => { q.again = v; soon(); }, { fuAgain: '' })] : []));
  let timer = 0; const stop = () => clearTimeout(timer), soon = () => { stop(); timer = setTimeout(show, 200); };
  return { cols, fields, fig, msgs, q, wanted, show, stop, right: [el('figure', { className: 'dc-plant-fig' }, fig, el('figcaption', { className: 'dc-note' }, tr('fu.plan.note'))), msgs] };

  function show() {
    const T = tryFootings(state(), wanted()), n = T.ok ? T.res.made + T.res.changed : 0, say = (text, cls = '') => el('li', { className: cls }, text);
    const over = T.over.size && T.res.ids.some((id) => T.over.has(id)) ? [say(tr('fu.over', { n: T.over.size }))] : [];
    msgs.replaceChildren(...(T.ok ? [] : [say(T.error, 'is-hard')]), ...over, ...T.problems.map((p) => say(p.text + (p.n > 1 ? ' (' + p.n + ')' : ''))), ...(T.ok && T.res.kept ? [say(tr('fu.kept', { n: T.res.kept }))] : []), ...(shared ? [say(tr('fu.shared', { n: shared }))] : []), ...(bare && !some ? [say(tr('fu.bare', { n: bare }))] : []), ...(n && !over.length && !T.problems.length ? [say(tr('fu.fits', { n }), 'is-ok')] : []));
    draw(T); heard(T, n);
  }
  function draw(T) {
    const mine = new Set([...(T.res?.ids || []), ...cols.flatMap((c) => c.own || c.shared || [])]), rect = (f, x, y, w, d) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => { const [X, Y] = spotOf(f, x + i * w / 2, y + j * d / 2); return [X, -Y]; }), pts = [], shapes = [], add = (p, cls) => { pts.push(...p); shapes.push(svg('polygon', { points: p.map((v) => v.map((k) => Math.round(k)).join(',')).join(' '), class: cls })); };
    for (const f of T.footings) { if (!mine.has(f.id) && !T.over.has(f.id)) continue; add(rect(f, 0, 0, f.L, f.B), 'dc-fu-foot' + (T.over.has(f.id) ? ' is-over' : '')); for (const p of f.peds || []) add(rect(f, p.x, p.y, p.w, p.d), 'dc-fu-ped'); }
    for (const c of cols) { const a = Math.atan2(c.F.v[1], c.F.v[0]) * 180 / Math.PI; add(rect({ x: c.F.p[0], y: c.F.p[1], rotation: a }, 0, 0, c.p.depth, c.p.width), 'dc-gen-column'); }
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, m = Math.max(w, h) * 0.05, size = Math.max(w, h) * 0.035, letter = new Map(groups.flatMap((g, i) => g.ids.map((id) => [id, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i] || String(i + 1)])));
    fig.setAttribute('viewBox', [x0 - m, y0 - m, w + 2 * m, h + 2 * m].map(Math.round).join(' '));
    fig.replaceChildren(...shapes, ...cols.map((c) => { const q2 = svg('text', { x: Math.round(c.F.p[0] + size * 0.6), y: Math.round(-c.F.p[1] - size * 0.4), 'font-size': Math.round(size) }); q2.textContent = letter.get(c.id); return q2; }));
  }
}

export function footUnderView(ctx) {
  const { ST, print, edit, selected, body, back, close } = ctx, picked = (selected?.() || []).filter((r) => r.kind === 'member' || r.kind === 'conn').map((r) => r.id), some = picked.length && footCols(ST.model.state, picked).cols.length ? picked : null;
  const btn = (key, data, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: data, onclick }, tr(key)), head = el('h3', { className: 'dc-sub' }, tr('fu.title')), make = btn('fu.make', { fuMake: '' }, go, 'btn-plot');
  if (!footCols(ST.model.state, some).cols.length) { body.replaceChildren(head, el('p', { className: 'dc-note', dataset: { fuNone: '' } }, tr('fu.none')), el('div', { className: 'dc-actions' }, btn('gen.btn.back', { fuBack: '' }, back))); return; }
  const P = footPanel(ctx, { state: () => ST.model.state, some, heard: (T, n) => { make.disabled = !n; } });
  body.replaceChildren(el('div', { className: 'dc-plant-cols' }, el('div', { className: 'dc-plant-left' }, head, el('p', { className: 'dc-note' }, tr(some ? 'fu.lede.some' : 'fu.lede', { n: P.cols.length })), P.fields), el('div', { className: 'dc-plant-right' }, ...P.right)),
    el('div', { className: 'dc-gen-foot' }, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, el('span', { className: 'dc-note' }, tr('fu.foot')), btn('gen.btn.back', { fuBack: '' }, back), make)));
  P.show();
  function go() {
    if (!commitBoxes(P.fields)) return; P.stop();
    const r = edit(tr('fu.undo'), (tx) => { const o = putFootings(tx, P.wanted()); return o.ids.length ? o : null; }); if (!r) return P.show();
    print(tr(r.changed ? 'fu.done.both' : 'fu.done', { n: r.made, m: r.changed })); close();
  }
}
