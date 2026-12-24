/* SPDX-License-Identifier: Apache-2.0 */
/**
 * carve-ui.js — the box "Notches, openings and other cuts" of a member's properties: a kind of cut, its sizes, a picture of the piece with it, and the cuts
 * there are. What it makes is in block-cut.js; nothing is added that takes nothing off, or that leaves the piece in two.
 *   attachCarve(ctx) → (m, part) → [element]
 */
import { el } from './ui-util.js';
import { commitBoxes } from './num-box.js';
import { t as tr } from './i18n.js';
import { getProfile } from './profiles.js';
import { isPartCut, onSection } from './part-cuts.js';
import { isCarve, blockOf, cutFault, CARVE_KINDS } from './block-cut.js';
import { slotNotes } from './end-cut.js';
import { carveLook } from './carve-view.js';
import { piecesOf } from './step-part.js';

const NS = 'http://www.w3.org/2000/svg';
const FIELDS = { notch: ['end', 'look', 'edge', 'length', 'depth', 'depthIn', 'r', 'side', 'deep'], skewed: ['end', 'long', 'short', 'side', 'deep'], corner: ['end', 'look', 'edge', 'along', 'across', 'side', 'deep'], opening: ['look', 'x', 'y', 'length', 'width', 'r', 'side', 'deep'], outline: ['end', 'look', 'pts', 'side', 'deep'], plane: ['end', 'web', 'flange', 'reach'] };
const MIN0 = new Set(['depthIn', 'r', 'long', 'short', 'deep']);

/** "0,150; 100,150,10" → [[0, 150], [100, 150, 10]], or null. A decimal comma is not taken: the comma parts the numbers. */
export function readPoints(text) {
  const rows = String(text).split(/[;\n]+/).map((q) => q.trim()).filter(Boolean).map((q) => q.split(/[\s,]+/).filter(Boolean).map(Number));
  return rows.length >= 3 && rows.every((q) => (q.length === 2 || q.length === 3) && q.every(Number.isFinite)) ? rows : null;
}

export function attachCarve(ctx) {
  const { ST, print, edit, numIn, selectIn, textIn, field, ROW_START } = ctx, kept = new Map();   // the form of each member while the window is made again
  return (m, part) => {
    const prof = getProfile(m.profile, ST.model.state.profiles); if (m.type === 'plate' || !part || !prof || !CARVE_KINDS.includes(prof.kind) || m.curve) return [];
    const box = el('div', { className: 'dc-block', dataset: { carve: '' } }, el('p', { className: 'dc-sub' }, tr('block.title'))), list = el('ul', { className: 'dc-list' }), own = m.cuts.filter(isCarve);
    for (const c of own) list.append(el('li', {}, el('span', {}, slotNotes({ ...part, cuts: [c] })[0] || ''),
      el('button', { type: 'button', className: 'shell-x', title: tr('block.remove'), 'aria-label': tr('block.remove'), onclick: () => { if (edit(tr('block.undo.remove'), (tx) => tx.removeCut(m.id, c.id)) !== null) print(tr('block.removed')); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))));
    if (!own.length) list.append(el('li', { className: 'dc-muted' }, tr('block.none')));
    const H = prof.depth, W = prof.width, r5 = (v) => Math.max(5, Math.round(v / 5) * 5);
    const key = m.id + '|' + m.profile + '|' + Math.round(part.length), f = kept.get(key) || {   // another length or section: numbers of its own
      form: 'notch', end: 'start', look: 'u', edge: 'high', length: 100, depth: r5(H * 0.2), depthIn: 0, r: 0, side: '', deep: 0, long: r5(W), short: 0, along: 50, across: r5(W * 0.3), x: Math.round(part.length / 2), y: Math.round(H / 2), width: r5(H * 0.3), web: 30, flange: 0, reach: 50, text: '0,0; 60,0; 40,30; 0,30' };
    kept.set(key, f); if (kept.size > 50) kept.delete(kept.keys().next().value);
    const form = el('form', { className: 'dc-props' }), pic = el('div', { className: 'dc-note', dataset: { carvePicture: '' } }), say = el('p', { className: 'dc-note', role: 'status', dataset: { carveSays: '' } });
    const asked = () => {
      const look = f.form === 'skewed' ? 'v' : f.look, pts = f.form === 'outline' ? readPoints(f.text) : null; if (f.form === 'outline' && !pts) return { error: 'pts' };
      const q = blockOf({ ...f, look, end: f.end || undefined, pts }, prof), xs = (q.cut?.pts || []).map((r) => r[0] + (q.cut.x || 0)); return xs.length && (f.form === 'opening' ? xs.every((x) => x <= 0) || xs.every((x) => x >= part.length) : f.end && Math.max(...xs) > part.length + 0.5) ? { error: 'long' } : q;
    };
    const tried = () => { const q = asked(); if (q.error) return q; if (!onSection(q.cut, prof)) return { error: 'outline' }; const p2 = { ...part, cuts: [...part.cuts, q.cut] }; let bad; try { bad = cutFault(p2, piecesOf); } catch { bad = 'two'; } return bad ? { warn: bad } : { ...q, part: p2 }; };
    const text = (q) => (q.error ? tr('block.err.' + q.error, { l: Math.round(part.length) }) : tr('block.warn.' + q.warn, { profile: m.profile }));
    const picture = () => { const q = tried(); pic.replaceChildren(); say.textContent = q.part ? tr('block.preview') : text(q); if (q.part) pic.append(drawn(q.part, f)); };
    const make = () => {
      form.replaceChildren();
      const opt = (k, rows, v = f[k]) => form.append(...field(tr('block.f.' + k), selectIn(rows, v, (x) => { f[k] = x; make(); }, { id: 'dc-carve-' + k })));
      const num = (k) => form.append(...field(tr('block.f.' + k), numIn(f[k], (v) => { f[k] = v; picture(); }, { id: 'dc-carve-' + k, ...(k === 'web' || k === 'flange' ? { min: -88, max: 88 } : k === 'y' || k === 'x' ? {} : { min: MIN0.has(k) ? 0 : 0.5 }) })));
      opt('form', Object.keys(FIELDS).map((k) => [k, tr('block.form.' + k)]));
      if (f.form !== 'outline' && !f.end) f.end = 'start';
      if (f.form === 'skewed' && !f.side) { f.side = '+'; f.deep ||= r5(H * 0.2); }
      const look = f.form === 'skewed' ? 'v' : f.look;
      for (const k of FIELDS[f.form]) {
        if (k === 'end') opt('end', [['start', tr('app.member.start')], ['end', tr('app.member.end')], ...(f.form === 'outline' ? [['', tr('block.f.end.none')]] : [])]);
        else if (k === 'look') opt('look', ['u', 'v'].map((q) => [q, tr('block.look.' + q)]));
        else if (k === 'edge') opt('edge', ['high', 'low'].map((q) => [q, tr('block.edge.' + look + '.' + q)]));
        else if (k === 'side') opt('side', [...(f.form === 'skewed' ? [] : [['', tr('block.side.all')]]), ...['+', '-'].map((q) => [q, tr('block.side.' + look + q)])]);
        else if (k === 'deep') { if (f.side) num('deep'); }
        else if (k === 'pts') { const i = textIn(f.text, (v) => { f.text = v; picture(); }, { max: 600, id: 'dc-carve-pts' }); i.title = tr('block.err.pts'); form.append(...field(tr('block.f.pts'), i)); }
        else num(k);
      }
      form.append(pic, say, el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc', id: 'dc-carve-add' }, tr('block.add'))));
      picture();
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault(); if (!commitBoxes(form)) return;
      const q = tried(); if (!q.part) { say.textContent = text(q); print(text(q)); return; }
      if (edit(tr('block.undo.add'), (tx) => tx.addCut(m.id, q.cut)) !== null) print(tr('block.added'));
    });
    make(); box.append(list, form);
    return [box];
  };
}

/** The piece near the cut, from the side and from above, as it will be. */
function drawn(part, f) {
  const p = part.profile, L = part.length, cut = part.cuts.at(-1), long = Math.min(L, Math.max(3 * p.depth, 2.5 * (cut.length || 0))), mid = cut.end === 'start' ? long / 2 : cut.end === 'end' ? L - long / 2 : Math.max(long / 2, Math.min(L - long / 2, cut.x)), x0 = mid - long / 2, gap = p.depth * 0.15, H = p.depth + gap + p.width, svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', [-long * 0.02, -H * 0.03, long * 1.04, H * 1.06].join(' ')); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', tr('block.preview')); svg.style.cssText = 'width:100%;max-height:170px;display:block';
  for (const [view, y0, half] of [['front', 0, p.depth / 2], ['top', p.depth + gap, p.width / 2]]) for (const q of carveLook(part, view)) {
    let [a, b] = q.pts; if ((a[0] < x0 && b[0] < x0) || (a[0] > x0 + long && b[0] > x0 + long)) continue;
    const at = (x) => Math.max(x0, Math.min(x0 + long, x)), on = (x) => a[1] + (b[1] - a[1]) * (b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0])), l = document.createElementNS(NS, 'line'), xa = at(a[0]), xb = at(b[0]);
    [['x1', xa - x0], ['y1', y0 + half - (xa === a[0] ? a[1] : on(xa))], ['x2', xb - x0], ['y2', y0 + half - (xb === b[0] ? b[1] : on(xb))], ['stroke', 'currentColor'], ['stroke-width', q.hidden ? 1 : 1.6], ['vector-effect', 'non-scaling-stroke'], ...(q.hidden ? [['stroke-dasharray', '4 3']] : [])].forEach(([k, v]) => l.setAttribute(k, v));
    svg.append(l);
  }
  return svg;
}
