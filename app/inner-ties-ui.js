/* SPDX-License-Identifier: Apache-2.0 */
/**
 * inner-ties-ui.js — the choice of the ties of the bars between the corners of a column or a pedestal (rc/inner-ties.js): which bars get a crosstie or a further closed tie, what hooks, and a small section to click
 * them on, with what comes of it in words.
 *
 *   innerField(ui, o) → [nodes] for a form in two columns
 *     ui = { field(label, control) → [nodes], selectIn(options, value, go, { id }) }
 *     o = { id, label, inner (the record or null), nw, nd, w, d (the section, mm), gaps ([along the width, along the depth] clear between two bars), bars (how many in all),
 *           state { want, held, free: each { w: [i], d: [i] }, top: { n, of } (ties that have no crossties) }, checked (is the rule for bars that are not held looked at), set(inner | null) }
 *   A click gives 'list' with the bars as they are drawn and that one changed, so that nothing else changes with it; with further closed ties it stays 'hoops', and they go round the bars that are
 *   left, two by two (rc/hoops.js ringsOf).
 */
import { el } from './ui-util.js';
import { wanted } from './rc/inner-ties.js';
import { ringsOf } from './rc/hoops.js';
import { barsWords } from './rc-ties.js';
import { t } from './i18n.js';

const SVG = 'http://www.w3.org/2000/svg', SIZE = 150, IN = 20;
const mk = (name, attrs, ...kids) => { const n = document.createElementNS(SVG, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); n.append(...kids); return n; };

/** The section: the ties as they are, and each bar between the corners a button. */
function section({ nw, nd, w, d, state, inner }, toggle, id) {
  const k = (SIZE - 2 * IN) / Math.max(w, d), W = w * k, D = d * k, x = (i) => IN + 9 + (W - 18) * i / (nw - 1), y = (i) => IN + D - 9 - (D - 18) * i / (nd - 1);
  const svg = mk('svg', { viewBox: `0 0 ${W + 2 * IN} ${D + 2 * IN}`, width: W + 2 * IN, height: D + 2 * IN, role: 'group', 'aria-label': t('bar2.tie.section'), 'data-inner-section': '' });
  svg.style.cssText = 'background:#fff;border:1px solid #bbb;touch-action:manipulation;user-select:none';
  svg.append(mk('rect', { x: IN, y: IN, width: W, height: D, fill: '#eee', stroke: '#444' }), mk('rect', { x: IN + 4, y: IN + 4, width: W - 8, height: D - 8, rx: 4, fill: 'none', stroke: '#27a', 'stroke-width': 1.5 }));
  const cut = (s) => (inner.k === 'hoops' ? ringsOf(state.want[s]) : { rings: [], cross: state.want[s] }), W2 = cut('w'), D2 = cut('d'), ring = (x0, y0, x1, y1) => svg.append(mk('rect', { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0), rx: 4, fill: 'none', stroke: '#27a', 'stroke-width': 1.5, 'data-inner-ring': '' }));
  for (const [i, j] of W2.rings) ring(x(i) - 6, IN + 4, x(j) + 6, IN + D - 4);
  for (const [i, j] of D2.rings) ring(IN + 4, y(i) + 6, IN + W - 4, y(j) - 6);
  for (const i of W2.cross) svg.append(mk('line', { x1: x(i), x2: x(i), y1: IN + 4, y2: IN + D - 4, stroke: '#27a', 'stroke-width': 1.5 }));
  for (const i of D2.cross) svg.append(mk('line', { y1: y(i), y2: y(i), x1: IN + 4, x2: IN + W - 4, stroke: '#27a', 'stroke-width': 1.5 }));
  const dot = (cx, cy, side, i) => {
    const on = !side || state.held[side].includes(i), wrong = side && !on && (state.free[side].includes(i) || state.want[side].includes(i));
    const c = mk('circle', { cx, cy, r: 5, fill: on ? '#222' : wrong ? '#c22' : '#fff', stroke: wrong ? '#c22' : '#222', 'stroke-width': 1.5 }); if (!side) return c;
    const hit = mk('circle', { cx, cy, r: 9, fill: 'transparent' }), g = mk('g', { style: 'cursor:pointer', 'data-inner-bar': side + i }, c, hit);
    g.addEventListener('click', () => toggle(side, i)); return g;
  };
  for (const [i, j] of [[0, 0], [nw - 1, 0], [0, nd - 1], [nw - 1, nd - 1]]) svg.append(dot(x(i), y(j)));
  const num = (tx, ty, i) => { const n = mk('text', { x: tx, y: ty, 'font-size': 10, 'text-anchor': 'middle', fill: '#333' }); n.textContent = String(i); return n; };
  for (let i = 1; i < nw - 1; i++) svg.append(dot(x(i), y(0), 'w', i), dot(x(i), y(nd - 1), 'w', i), num(x(i), IN + D + 13, i));
  for (let i = 1; i < nd - 1; i++) svg.append(dot(x(0), y(i), 'd', i), dot(x(nw - 1), y(i), 'd', i), num(IN - 9, y(i) + 3.5, i));
  // the same by keyboard and for a screen reader: a box each, under the drawing
  const box = (side, i) => { const which = barsWords({ [side]: [i] }), c = el('input', { type: 'checkbox', checked: state.want[side].includes(i), id: id + '-' + side + i, dataset: { innerBox: side + i }, 'aria-label': t('bar2.tie.bar', { which }) }); c.addEventListener('change', () => toggle(side, i)); return el('label', { className: 'dc-note', style: 'display:inline-flex;gap:3px;margin-right:8px' }, c, String(i)); };
  const row = (side, n) => (n > 2 ? [el('div', { className: 'dc-note' }, t('bar2.tie.along-' + side, { list: '' }).trim() + ': ', ...Array.from({ length: n - 2 }, (_, i) => box(side, i + 1)))] : []);   // i18n-ignore: a colon
  return [svg, ...row('w', nw), ...row('d', nd)];
}

export function innerField(ui, { id, label, inner, nw, nd, w, d, gaps, bars, state, checked, set }) {
  const now = wanted(inner, nw, nd, ...gaps), rings = inner?.k === 'hoops', first = inner?.k === 'list' && Math.max(now.w.length, now.d.length) > 1 ? now : wanted({ k: 'each' }, nw, nd, ...gaps);   // further closed ties start with every bar, or with those that were chosen
  const ends = inner?.ends || null, put = (k, more = {}) => set(k ? { k, ...(k === 'list' ? now : k === 'hoops' ? first : {}), ends, ...more } : null);
  const toggle = (side, i) => { const l = now[side]; put(rings ? 'hoops' : 'list', { ...now, [side]: l.includes(i) ? l.filter((v) => v !== i) : [...l, i].sort((a, b) => a - b) }); };
  const kinds = [['', t('bar2.tie.none')], ['rule', t('bar2.tie.by-rule')], ['each', t('bar2.tie.each')], ['list', t('bar2.tie.list')], ['hoops', t('bar2.tie.hoops')]];
  const out = [...ui.field(label, ui.selectIn(kinds, inner?.k || '', (k) => put(k), { id }))];
  if (inner && (!rings || ringsOf(now.w).cross.length || ringsOf(now.d).cross.length)) { const c = el('input', { type: 'checkbox', checked: ends === 135, id: id + '-ends' }); c.addEventListener('change', () => put(inner.k, { ...(rings ? now : {}), ends: c.checked ? 135 : null })); out.push(...ui.field(t('bar2.tie.ends'), c)); }
  const held = 4 + 2 * (state.held.w.length + state.held.d.length), free = barsWords(state.free), rest = held < bars;
  const says = t('bar2.tie.has', { n: bars, held }) + (state.top ? ' ' + t(rings ? 'bar2.tie.top-hoops' : 'bar2.tie.top', state.top) : '') + (!rest ? '' : ' ' + (!checked ? t('bar2.tie.ec') : free ? t('bar2.tie.free', { which: free }) : t('bar2.tie.ok')));
  out.push(el('div', { style: 'grid-column:1/-1', dataset: { innerTies: id } }, ...(inner?.k === 'list' || rings ? [...section({ nw, nd, w, d, state, inner }, toggle, id), el('p', { className: 'dc-note' }, t(rings ? 'bar2.tie.pick-hoops' : 'bar2.tie.pick'))] : []), el('p', { className: 'dc-note', dataset: { innerSays: '' } }, says)));
  return out;
}
